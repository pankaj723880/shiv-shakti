import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  db, auth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult,
  signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, collection, doc, setDoc, getDoc, deleteDoc, onSnapshot
} from './firebase';

const STORE_NAME = "Shiv Shakti Flour Mill and Masala Centre";
const STORE_LOCATION_DEFAULT = "Shiv Shakti Flour Mill and Masala Centre, Main Market, Sector 18";

const INITIAL_PRODUCTS = [];
const INITIAL_COUPONS = [];

const renderCouponDiscount = (coupon) => {
  const val = Number(coupon.discountValue || coupon.discountPercent || coupon.discountAmount || 0);
  if (val <= 0) return "Special Offer";
  const type = String(coupon.discountType || (coupon.discountPercent ? 'PERCENTAGE' : 'FLAT')).toUpperCase();
  return type === 'PERCENTAGE' ? `${val}% OFF` : `₹${val} OFF`;
};

const renderCouponDiscountFlat = (coupon) => {
  const val = Number(coupon.discountValue || coupon.discountPercent || coupon.discountAmount || 0);
  if (val <= 0) return "Special Offer";
  const type = String(coupon.discountType || (coupon.discountPercent ? 'PERCENTAGE' : 'FLAT')).toUpperCase();
  return type === 'PERCENTAGE' ? `${val}% OFF` : `Flat ₹${val} OFF`;
};

// Pure Deterministic Coupon Validator Engine
const evaluateCoupon = (coupon, cartItems) => {
  if (!coupon) {
    return { isValid: false, errorMessage: "Invalid coupon code.", discountAmount: 0 };
  }

  // Step 1: Active Check
  if (coupon.isActive === false) {
    return { isValid: false, errorMessage: "This coupon is currently inactive.", discountAmount: 0 };
  }

  // Step 2: Normalize Legacy Scopes
  const rawScope = String(coupon.scopeType || coupon.scope || "ALL_ITEMS").trim().toUpperCase();
  let scopeType = "ALL_ITEMS";
  if (rawScope === "SPECIFIC_ITEM" || rawScope === "SELECTED_ITEMS" || rawScope === "ITEM") {
    scopeType = "SPECIFIC_ITEM";
  } else if (rawScope === "SPECIFIC_CATEGORY" || rawScope === "CATEGORY") {
    scopeType = "SPECIFIC_CATEGORY";
  }

  const targetId = String(coupon.targetId || "").trim();
  const targetName = String(coupon.targetName || coupon.applicableCategory || coupon.applicableItemsLabel || "").trim().toLowerCase();

  // Step 3: Find Eligible Cart Items
  const eligibleItems = cartItems.filter(item => {
    if (!item || !item.qty || item.qty <= 0) return false;
    if (scopeType === "ALL_ITEMS") return true;

    const itemId = String(item.id || item.productId || "").trim();
    const itemName = String(item.name || "").trim().toLowerCase();
    const itemCat = String(item.category || "").trim().toLowerCase();

    if (scopeType === "SPECIFIC_ITEM") {
      if (targetId && itemId === targetId) return true;
      if (targetName && itemName === targetName) return true;
      if (targetName && itemName.includes(targetName)) return true;
      if (targetName && targetName.includes(itemName)) return true;

      if (Array.isArray(coupon.applicableItemIds) && coupon.applicableItemIds.some(id => String(id).trim() === itemId)) return true;
      return false;
    }

    if (scopeType === "SPECIFIC_CATEGORY") {
      if (targetName && itemCat === targetName) return true;
      if (targetId && itemCat === targetId.toLowerCase()) return true;

      if (Array.isArray(coupon.applicableCategories) && coupon.applicableCategories.some(cat => String(cat).trim().toLowerCase() === itemCat)) return true;
      return false;
    }

    return true;
  });

  const displayTargetName = coupon.targetName || coupon.applicableCategory || coupon.applicableItemsLabel || "eligible item";

  if (eligibleItems.length === 0) {
    return {
      isValid: false,
      errorMessage: `Add '${displayTargetName}' to your bag to use '${coupon.code}'.`,
      discountAmount: 0
    };
  }

  // Step 4: Minimum Order Check
  const cartSubtotal = cartItems.reduce((sum, item) => sum + (Number(item.price || item.storePrice || 0) * Number(item.qty || 0)), 0);
  const minOrder = Number(coupon.minOrderAmount || coupon.minSubtotal || 0);

  if (cartSubtotal < minOrder) {
    const neededMore = minOrder - cartSubtotal;
    return {
      isValid: false,
      errorMessage: `Add ₹${neededMore} more to use '${coupon.code}' (Min order ₹${minOrder}).`,
      discountAmount: 0
    };
  }

  // Step 5: Exact Discount Calculation
  const eligibleSubtotal = eligibleItems.reduce((sum, item) => sum + (Number(item.price || item.storePrice || 0) * Number(item.qty || 0)), 0);
  const discountPct = Number(coupon.discountPercent || coupon.discountValue || 0);

  let calcDiscount = 0;
  if (coupon.discountType === 'FLAT') {
    calcDiscount = Math.min(discountPct, eligibleSubtotal);
  } else {
    calcDiscount = Math.round(eligibleSubtotal * (discountPct / 100.0));
  }

  const discountAmount = Math.min(eligibleSubtotal, calcDiscount);

  return {
    isValid: true,
    errorMessage: null,
    discountAmount: discountAmount,
    eligibleSubtotal: eligibleSubtotal,
    cartSubtotal: cartSubtotal,
    appliedCouponCode: coupon.code
  };
};

const CATEGORIES = [
  "All",
  "Flour Mill & Chakki",
  "Grocery & Kitchen",
  "Spices & Masalas",
  "Pulses, Dals & Rice",
  "Edible Oils & Ghee",
  "Snacks & Drinks",
  "Personal Care & Household"
];

const PICKUP_SLOTS = [
  "In 30 Mins",
  "In 1 Hour",
  "Today 4:00 PM - 6:00 PM",
  "Today 6:00 PM - 8:00 PM",
  "Tomorrow Morning (8:00 AM - 10:00 AM)"
];

const DEFAULT_FALLBACK_IMAGE = "https://images.unsplash.com/photo-1542838132-92c53300491e?w=800";

// Comprehensive Media Resolver checking all field aliases & raw Base64 / HTTP
const resolveMediaSrc = (item) => {
  if (!item) return DEFAULT_FALLBACK_IMAGE;

  let candidate = "";
  if (typeof item === 'string') {
    candidate = item;
  } else if (typeof item === 'object') {
    candidate = item.imageUrl || item.mediaUrl || item.bannerUrl || item.bannerImageUrl || item.image || item.img || item.photoUrl || item.imageBase64 || item.mediaUri || item.thumbnail || "";
  }

  if (!candidate || typeof candidate !== 'string') return DEFAULT_FALLBACK_IMAGE;
  const trimmed = candidate.trim();
  if (trimmed.length === 0) return DEFAULT_FALLBACK_IMAGE;

  // Ignore broken local device URIs (content://, file://, /storage/...)
  if (trimmed.startsWith('content://') || trimmed.startsWith('file://') || trimmed.startsWith('/storage/')) {
    return DEFAULT_FALLBACK_IMAGE;
  }

  // Already valid HTTP/HTTPS or relative path
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/')) {
    return trimmed;
  }

  // Already a Data URI
  if (trimmed.startsWith('data:image/')) {
    return trimmed;
  }

  // Raw Base64 string -> prefix with data:image/jpeg;base64,
  if (trimmed.length > 50 && !trimmed.includes(' ')) {
    return `data:image/jpeg;base64,${trimmed}`;
  }

  return DEFAULT_FALLBACK_IMAGE;
};

const resolveProductImageUrl = (item) => resolveMediaSrc(item);

// Guest Cart ID Helper
const getGuestCartId = () => {
  try {
    let gid = localStorage.getItem("shiv_shakti_guest_cart_id");
    if (!gid) {
      gid = "guest_" + Math.random().toString(36).substring(2, 10);
      localStorage.setItem("shiv_shakti_guest_cart_id", gid);
    }
    return gid;
  } catch (_) {
    return "guest_default";
  }
};

// Sanitize cart items before saving to Firestore to prevent nested arrays or undefined values
const sanitizeCartItems = (cartState, productsList) => {
  const sanitizedItems = [];
  const cartMap = {};

  if (cartState && typeof cartState === 'object') {
    Object.entries(cartState).forEach(([pid, qty]) => {
      if (!pid || typeof qty !== 'number' || qty <= 0) return;
      const cleanQty = Math.floor(qty);
      if (cleanQty <= 0) return;

      cartMap[String(pid)] = cleanQty;

      const prod = productsList.find(p => p.id === pid || p.productId === pid || p.name === pid) || {};
      const safePrice = typeof prod.storePrice === 'number' ? prod.storePrice : (typeof prod.price === 'number' ? prod.price : 100);
      const safeMrp = typeof prod.mrp === 'number' ? prod.mrp : safePrice;
      const safeImg = typeof prod.imageUrl === 'string' ? prod.imageUrl.trim() : "";

      sanitizedItems.push({
        id: String(pid),
        productId: String(pid),
        name: String(prod.name || pid),
        unit: String(prod.unit || "1 Pack"),
        price: safePrice,
        mrp: safeMrp,
        qty: cleanQty,
        subtotal: safePrice * cleanQty,
        imageUrl: safeImg
      });
    });
  }

  return { cartMap, sanitizedItems };
};

// Persist Cart to Firestore Collections (shiv_shakti_carts, carts, and users/{uid})
const saveCartToFirestore = async (cartState, userId, productsList) => {
  if (!userId) return;
  const { cartMap, sanitizedItems } = sanitizeCartItems(cartState, productsList);
  const totalCount = sanitizedItems.reduce((acc, item) => acc + item.qty, 0);
  const totalSubtotal = sanitizedItems.reduce((acc, item) => acc + item.subtotal, 0);

  const cartPayload = {
    userId: String(userId),
    cartMap: cartMap,
    cart: cartMap,
    items: sanitizedItems,
    itemCount: totalCount,
    subtotal: totalSubtotal,
    updatedAt: new Date().toISOString()
  };

  try {
    await setDoc(doc(db, "users", userId), { cart: cartMap, cartMap: cartMap }, { merge: true });
    await setDoc(doc(db, "shiv_shakti_carts", userId), cartPayload, { merge: true });
    await setDoc(doc(db, "carts", userId), cartPayload, { merge: true });
  } catch (err) {
    console.error("[Cart Sync] Failed to write cart to Firestore:", err);
  }
};

const saveWishlistToFirestore = async (wishlistArray, userId) => {
  if (!userId) return;
  try {
    await setDoc(doc(db, "users", userId), { wishlist: wishlistArray }, { merge: true });
    await setDoc(doc(db, "shiv_shakti_users", userId), { wishlist: wishlistArray }, { merge: true });
  } catch (err) {
    console.error("[Wishlist Sync] Failed to write wishlist to Firestore:", err);
  }
};

// Image Fallback Component with Media Source Resolution & Object-Cover Rendering
function ProductImage({ src, alt, className = "" }) {
  const [imgError, setImgError] = useState(false);
  const resolvedSrc = resolveMediaSrc(src);

  if (imgError || !resolvedSrc) {
    return (
      <div className={`flex flex-col items-center justify-center bg-[#1c1d21] border border-[#dfb25e]/30 text-[#e5bc69] ${className}`}>
        <span className="material-symbols-outlined text-2xl text-[#e5bc69] mb-0.5">grain</span>
        <span className="text-[8px] font-bold uppercase tracking-wider text-[#f5f2eb] text-center px-1">Shiv Shakti</span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt || "Product"}
      className={`w-full h-full object-cover ${className}`}
      onError={() => {
        setImgError(true);
      }}
    />
  );
}

// Pure JS Standards-Compliant Scannable QR Code Generator Module (Kazuhiko Arase Model 2)
function QRCode(typeNumber, errorCorrectionLevel) {
  this.typeNumber = typeNumber;
  this.errorCorrectionLevel = errorCorrectionLevel;
  this.modules = null;
  this.moduleCount = 0;
  this.dataCache = null;
  this.dataList = [];
}
QRCode.prototype = {
  addData: function(data) {
    var newData = new QR8bitByte(data);
    this.dataList.push(newData);
    this.dataCache = null;
  },
  isDark: function(row, col) {
    if (row < 0 || this.moduleCount <= row || col < 0 || this.moduleCount <= col) {
      throw new Error(row + "," + col);
    }
    return this.modules[row][col];
  },
  getModuleCount: function() { return this.moduleCount; },
  make: function() { this.makeImpl(false, this.getBestMaskPattern()); },
  makeImpl: function(test, maskPattern) {
    this.moduleCount = this.typeNumber * 4 + 17;
    this.modules = new Array(this.moduleCount);
    for (var row = 0; row < this.moduleCount; row++) {
      this.modules[row] = new Array(this.moduleCount);
      for (var col = 0; col < this.moduleCount; col++) {
        this.modules[row][col] = null;
      }
    }
    this.setupPositionProbePattern(0, 0);
    this.setupPositionProbePattern(this.moduleCount - 7, 0);
    this.setupPositionProbePattern(0, this.moduleCount - 7);
    this.setupPositionAdjustPattern();
    this.setupTimingPattern();
    this.setupTypeInfo(test, maskPattern);
    if (this.typeNumber >= 7) this.setupTypeNumber(test);
    if (this.dataCache == null) {
      this.dataCache = QRCode.createData(this.typeNumber, this.errorCorrectionLevel, this.dataList);
    }
    this.mapData(this.dataCache, maskPattern);
  },
  setupPositionProbePattern: function(row, col) {
    for (var r = -1; r <= 7; r++) {
      if (row + r <= -1 || this.moduleCount <= row + r) continue;
      for (var c = -1; c <= 7; c++) {
        if (col + c <= -1 || this.moduleCount <= col + c) continue;
        if ((0 <= r && r <= 6 && (c == 0 || c == 6)) || (0 <= c && c <= 6 && (r == 0 || r == 6)) || (2 <= r && r <= 4 && 2 <= c && c <= 4)) {
          this.modules[row + r][col + c] = true;
        } else {
          this.modules[row + r][col + c] = false;
        }
      }
    }
  },
  getBestMaskPattern: function() {
    var minLostPoint = 0, bestMaskPattern = 0;
    for (var i = 0; i < 8; i++) {
      this.makeImpl(true, i);
      var lostPoint = QRUtil.getLostPoint(this);
      if (i == 0 || minLostPoint > lostPoint) { minLostPoint = lostPoint; bestMaskPattern = i; }
    }
    return bestMaskPattern;
  },
  setupTimingPattern: function() {
    for (var r = 8; r < this.moduleCount - 8; r++) {
      if (this.modules[r][6] != null) continue;
      this.modules[r][6] = (r % 2 == 0);
    }
    for (var c = 8; c < this.moduleCount - 8; c++) {
      if (this.modules[6][c] != null) continue;
      this.modules[6][c] = (c % 2 == 0);
    }
  },
  setupPositionAdjustPattern: function() {
    var pos = QRUtil.getPatternPosition(this.typeNumber);
    for (var i = 0; i < pos.length; i++) {
      for (var j = 0; j < pos.length; j++) {
        var row = pos[i], col = pos[j];
        if (this.modules[row][col] != null) continue;
        for (var r = -2; r <= 2; r++) {
          for (var c = -2; c <= 2; c++) {
            if (r == -2 || r == 2 || c == -2 || c == 2 || (r == 0 && c == 0)) {
              this.modules[row + r][col + c] = true;
            } else {
              this.modules[row + r][col + c] = false;
            }
          }
        }
      }
    }
  },
  setupTypeInfo: function(test, maskPattern) {
    var data = (this.errorCorrectionLevel << 3) | maskPattern;
    var bits = QRUtil.getBCHTypeInfo(data);
    for (var i = 0; i < 15; i++) {
      var mod = (!test && ((bits >> i) & 1) == 1);
      if (i < 6) this.modules[i][8] = mod;
      else if (i < 8) this.modules[i + 1][8] = mod;
      else this.modules[this.moduleCount - 15 + i][8] = mod;

      if (i < 8) this.modules[8][this.moduleCount - i - 1] = mod;
      else if (i < 9) this.modules[8][15 - i - 1 + 1] = mod;
      else this.modules[8][15 - i - 1] = mod;
    }
    this.modules[this.moduleCount - 8][8] = (!test);
  },
  setupTypeNumber: function(test) {
    var bits = QRUtil.getBCHTypeNumber(this.typeNumber);
    for (var i = 0; i < 18; i++) {
      var mod = (!test && ((bits >> i) & 1) == 1);
      this.modules[Math.floor(i / 3)][i % 3 + this.moduleCount - 8 - 3] = mod;
      this.modules[i % 3 + this.moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
    }
  },
  mapData: function(data, maskPattern) {
    var inc = -1, row = this.moduleCount - 1, bitIndex = 7, byteIndex = 0;
    for (var col = this.moduleCount - 1; col > 0; col -= 2) {
      if (col == 6) col--;
      while (true) {
        for (var c = 0; c < 2; c++) {
          if (this.modules[row][col - c] == null) {
            var dark = false;
            if (byteIndex < data.length) {
              dark = (((data[byteIndex] >>> bitIndex) & 1) == 1);
            }
            if (QRUtil.getMask(maskPattern, row, col - c)) dark = !dark;
            this.modules[row][col - c] = dark;
            bitIndex--;
            if (bitIndex == -1) { byteIndex++; bitIndex = 7; }
          }
        }
        row += inc;
        if (row < 0 || this.moduleCount <= row) { row -= inc; inc = -inc; break; }
      }
    }
  }
};

function QR8bitByte(data) { this.mode = 4; this.data = data; }
QR8bitByte.prototype = {
  getLength: function() { return this.data.length; },
  write: function(buffer) {
    for (var i = 0; i < this.data.length; i++) buffer.put(this.data.charCodeAt(i), 8);
  }
};

function QRBitBuffer() { this.buffer = []; this.length = 0; }
QRBitBuffer.prototype = {
  get: function(index) { return ((this.buffer[Math.floor(index / 8)] >>> (7 - index % 8)) & 1) == 1; },
  put: function(num, length) {
    for (var i = 0; i < length; i++) this.putBit(((num >>> (length - i - 1)) & 1) == 1);
  },
  putBit: function(bit) {
    var bufIndex = Math.floor(this.length / 8);
    if (this.buffer.length <= bufIndex) this.buffer.push(0);
    if (bit) this.buffer[bufIndex] |= (0x80 >>> (this.length % 8));
    this.length++;
  }
};

var QRMath = {
  glog: function(n) { if (n < 1) throw new Error("glog(" + n + ")"); return QRMath.LOG_TABLE[n]; },
  gexp: function(n) { while (n < 0) n += 255; while (n >= 255) n -= 255; return QRMath.EXP_TABLE[n]; },
  EXP_TABLE: new Array(256), LOG_TABLE: new Array(256)
};
for (var i = 0; i < 8; i++) QRMath.EXP_TABLE[i] = 1 << i;
for (var i = 8; i < 256; i++) QRMath.EXP_TABLE[i] = QRMath.EXP_TABLE[i - 4] ^ QRMath.EXP_TABLE[i - 5] ^ QRMath.EXP_TABLE[i - 8] ^ QRMath.EXP_TABLE[i - 1];
for (var i = 0; i < 255; i++) QRMath.LOG_TABLE[QRMath.EXP_TABLE[i]] = i;

function QRPolynomial(num, shift) {
  if (num.length == undefined) throw new Error(num.length + "/" + shift);
  var offset = 0;
  while (offset < num.length && num[offset] == 0) offset++;
  this.num = new Array(num.length - offset + shift);
  for (var i = 0; i < num.length - offset; i++) this.num[i] = num[offset + i];
}
QRPolynomial.prototype = {
  get: function(index) { return this.num[index]; },
  getLength: function() { return this.num.length; },
  multiply: function(e) {
    var num = new Array(this.getLength() + e.getLength() - 1);
    for (var i = 0; i < this.getLength(); i++) {
      for (var j = 0; j < e.getLength(); j++) {
        num[i + j] ^= QRMath.gexp(QRMath.glog(this.get(i)) + QRMath.glog(e.get(j)));
      }
    }
    return new QRPolynomial(num, 0);
  },
  mod: function(e) {
    if (this.getLength() - e.getLength() < 0) return this;
    var ratio = QRMath.glog(this.get(0)) - QRMath.glog(e.get(0));
    var num = new Array(this.getLength());
    for (var i = 0; i < this.getLength(); i++) num[i] = this.get(i);
    for (var i = 0; i < e.getLength(); i++) num[i] ^= QRMath.gexp(QRMath.glog(e.get(i)) + ratio);
    return new QRPolynomial(num, 0).mod(e);
  }
};

var QRSpec = {
  RS_BLOCK_TABLE: [
    [1, 26, 19], [1, 26, 16], [1, 26, 13], [1, 26, 9],
    [1, 44, 34], [1, 44, 28], [1, 44, 22], [1, 44, 16],
    [1, 70, 55], [1, 70, 44], [2, 35, 17], [2, 35, 13],
    [1, 100, 80], [2, 50, 32], [2, 50, 24], [4, 25, 9],
    [1, 134, 108], [2, 67, 43], [2, 33, 15], [2, 33, 11],
    [2, 86, 68], [4, 43, 27], [4, 43, 19], [4, 43, 15],
    [2, 98, 78], [4, 49, 31], [2, 32, 14], [4, 39, 13],
    [2, 121, 97], [2, 60, 38], [4, 40, 18], [4, 40, 14]
  ],
  getRSBlocks: function(typeNumber, errorCorrectionLevel) {
    var offset = (typeNumber - 1) * 4 + errorCorrectionLevel;
    var row = QRSpec.RS_BLOCK_TABLE[offset];
    return [{ count: row[0], totalCount: row[1], dataCount: row[2] }];
  }
};

QRCode.createData = function(typeNumber, errorCorrectionLevel, dataList) {
  var rsBlocks = QRSpec.getRSBlocks(typeNumber, errorCorrectionLevel);
  var buffer = new QRBitBuffer();
  for (var i = 0; i < dataList.length; i++) {
    var data = dataList[i];
    buffer.put(data.mode, 4);
    buffer.put(data.getLength(), QRUtil.getLengthInBits(data.mode, typeNumber));
    data.write(buffer);
  }
  var totalDataCount = 0;
  for (var i = 0; i < rsBlocks.length; i++) totalDataCount += rsBlocks[i].dataCount;
  if (buffer.length + 4 <= totalDataCount * 8) buffer.put(0, 4);
  while (buffer.length % 8 != 0) buffer.putBit(false);
  while (true) {
    if (buffer.length >= totalDataCount * 8) break;
    buffer.put(0xec, 8);
    if (buffer.length >= totalDataCount * 8) break;
    buffer.put(0x11, 8);
  }
  return QRCode.createBytes(buffer, rsBlocks);
};

QRCode.createBytes = function(buffer, rsBlocks) {
  var offset = 0, maxDcCount = 0, maxEcCount = 0;
  var dcdata = new Array(rsBlocks.length), ecdata = new Array(rsBlocks.length);
  for (var r = 0; r < rsBlocks.length; r++) {
    var dcCount = rsBlocks[r].dataCount, ecCount = rsBlocks[r].totalCount - dcCount;
    maxDcCount = Math.max(maxDcCount, dcCount);
    maxEcCount = Math.max(maxEcCount, ecCount);
    dcdata[r] = new Array(dcCount);
    for (var i = 0; i < dcdata[r].length; i++) dcdata[r][i] = 0xff & buffer.buffer[i + offset];
    offset += dcCount;
    var rsPoly = QRUtil.getErrorCorrectionPolynomial(ecCount);
    var rawPoly = new QRPolynomial(dcdata[r], rsPoly.getLength() - 1);
    var modPoly = rawPoly.mod(rsPoly);
    ecdata[r] = new Array(rsPoly.getLength() - 1);
    for (var i = 0; i < ecdata[r].length; i++) {
      var modIndex = i + modPoly.getLength() - ecdata[r].length;
      ecdata[r][i] = (modIndex >= 0) ? modPoly.get(modIndex) : 0;
    }
  }
  var totalCodeCount = 0;
  for (var i = 0; i < rsBlocks.length; i++) totalCodeCount += rsBlocks[i].totalCount;
  var data = new Array(totalCodeCount), index = 0;
  for (var i = 0; i < maxDcCount; i++) {
    for (var r = 0; r < rsBlocks.length; r++) if (i < dcdata[r].length) data[index++] = dcdata[r][i];
  }
  for (var i = 0; i < maxEcCount; i++) {
    for (var r = 0; r < rsBlocks.length; r++) if (i < ecdata[r].length) data[index++] = ecdata[r][i];
  }
  return data;
};

var QRUtil = {
  PATTERN_POSITION_TABLE: [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42]],
  G15: (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0),
  G18: (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0),
  G15_MASK: (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1),
  getBCHTypeInfo: function(data) {
    var d = data << 10;
    while (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G15) >= 0) {
      d ^= (QRUtil.G15 << (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G15)));
    }
    return ((data << 10) | d) ^ QRUtil.G15_MASK;
  },
  getBCHTypeNumber: function(data) {
    var d = data << 12;
    while (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G18) >= 0) {
      d ^= (QRUtil.G18 << (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G18)));
    }
    return (data << 12) | d;
  },
  getBCHDigit: function(data) {
    var digit = 0;
    while (data != 0) { digit++; data >>>= 1; }
    return digit;
  },
  getPatternPosition: function(typeNumber) { return QRUtil.PATTERN_POSITION_TABLE[typeNumber - 1] || []; },
  getMask: function(maskPattern, i, j) {
    switch (maskPattern) {
      case 0: return (i + j) % 2 == 0;
      case 1: return i % 2 == 0;
      case 2: return j % 3 == 0;
      case 3: return (i + j) % 3 == 0;
      case 4: return (Math.floor(i / 2) + Math.floor(j / 3)) % 2 == 0;
      case 5: return (i * j) % 2 + (i * j) % 3 == 0;
      case 6: return ((i * j) % 2 + (i * j) % 3) % 2 == 0;
      case 7: return ((i * j) % 3 + (i + j) % 2) % 2 == 0;
      default: throw new Error("bad maskMode:" + maskPattern);
    }
  },
  getErrorCorrectionPolynomial: function(errorCorrectionLength) {
    var a = new QRPolynomial([1], 0);
    for (var i = 0; i < errorCorrectionLength; i++) {
      a = a.multiply(new QRPolynomial([1, QRMath.gexp(i)], 0));
    }
    return a;
  },
  getLengthInBits: function(mode, type) { return (1 <= type && type < 10) ? 8 : 16; },
  getLostPoint: function(qrCode) {
    var moduleCount = qrCode.getModuleCount(), lostPoint = 0;
    for (var row = 0; row < moduleCount; row++) {
      for (var col = 0; col < moduleCount; col++) {
        var sameCount = 0, dark = qrCode.isDark(row, col);
        for (var r = -1; r <= 1; r++) {
          if (row + r < 0 || moduleCount <= row + r) continue;
          for (var c = -1; c <= 1; c++) {
            if (col + c < 0 || moduleCount <= col + c) continue;
            if (r == 0 && c == 0) continue;
            if (dark == qrCode.isDark(row + r, col + c)) sameCount++;
          }
        }
        if (sameCount > 5) lostPoint += (3 + sameCount - 5);
      }
    }
    return lostPoint;
  }
};

// Crisp 2D Scannable QR Code SVG Rendering Component
function QRCodeDisplay({ value, size = 140 }) {
  const [qrMatrix, setQrMatrix] = useState(null);

  useEffect(() => {
    try {
      const payloadStr = String(value || "");
      let typeNum = 2;
      if (payloadStr.length > 28) typeNum = 4;
      if (payloadStr.length > 70) typeNum = 6;
      if (payloadStr.length > 120) typeNum = 8;

      var qr = new QRCode(typeNum, 0); // Level L Error Correction
      qr.addData(payloadStr);
      qr.make();

      var count = qr.getModuleCount();
      var modules = [];
      for (var r = 0; r < count; r++) {
        var row = [];
        for (var c = 0; c < count; c++) {
          row.push(qr.isDark(r, c));
        }
        modules.push(row);
      }
      setQrMatrix({ count, modules });
    } catch (e) {
      console.error("[QRCodeDisplay] Generation error:", e);
    }
  }, [value]);

  if (!qrMatrix) {
    return (
      <div style={{ width: size, height: size }} className="bg-white flex items-center justify-center border border-slate-200 rounded-xl mx-auto">
        <span className="text-xs text-slate-400 font-bold">Generating QR...</span>
      </div>
    );
  }

  const quietZone = 2; // Standards quiet margin
  const totalCells = qrMatrix.count + quietZone * 2;
  const cellSize = size / totalCells;

  return (
    <div className="bg-white p-2 rounded-2xl shadow-2xs border border-slate-200 inline-block mx-auto">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="block mx-auto"
        shapeRendering="crispEdges"
      >
        <rect width={size} height={size} fill="#FFFFFF" />
        {qrMatrix.modules.map((row, r) =>
          row.map((isDark, c) =>
            isDark ? (
              <rect
                key={`${r}-${c}`}
                x={(c + quietZone) * cellSize}
                y={(r + quietZone) * cellSize}
                width={cellSize + 0.05}
                height={cellSize + 0.05}
                fill="#0F172A"
              />
            ) : null
          )
        )}
      </svg>
    </div>
  );
}

// Recursive sanitizer to strip `undefined` values and flatten nested arrays for Firestore setDoc/addDoc
const sanitizeForFirestore = (val) => {
  if (val === undefined) return null;
  if (val === null) return null;
  if (typeof val === 'function') return null;

  if (Array.isArray(val)) {
    return val.map(item => {
      if (Array.isArray(item)) {
        // Flatten nested array into a clean flat map object
        return {
          name: String(item[0] || "Grocery Item"),
          unit: String(item[1] || "1 Pack"),
          qty: Number(item[2] || 1)
        };
      }
      return sanitizeForFirestore(item);
    });
  }

  if (typeof val === 'object' && val !== null) {
    const cleaned = {};
    for (const key of Object.keys(val)) {
      const cleanedVal = sanitizeForFirestore(val[key]);
      if (cleanedVal !== undefined && cleanedVal !== null) {
        cleaned[key] = cleanedVal;
      }
    }
    return cleaned;
  }

  return val;
};

const getOrderItemsList = (order) => {
  if (!order) return [];
  if (Array.isArray(order.itemsList) && order.itemsList.length > 0) {
    return order.itemsList.map(it => {
      if (Array.isArray(it)) {
        return { name: it[0] || "Grocery Item", unit: it[1] || "Pack", qty: it[2] || 1, price: 0 };
      }
      return {
        name: it.name || it.first || "Grocery Item",
        unit: it.unit || it.second || "Pack",
        qty: it.qty || it.third || 1,
        price: it.price || it.storePrice || 0
      };
    });
  }
  if (Array.isArray(order.items) && order.items.length > 0) {
    return order.items.map(it => ({
      name: it.name || it.productName || "Grocery Item",
      unit: it.unit || it.pack || "Pack",
      qty: it.qty || it.quantity || 1,
      price: it.price || it.storePrice || 0
    }));
  }
  if (order.itemsSummary && typeof order.itemsSummary === 'string') {
    const parts = order.itemsSummary.split(",").map(p => p.trim());
    return parts.map(p => {
      const match = p.match(/^(.*?)\s*\((\d+)\)$/);
      if (match) {
        return { name: match[1], unit: "Standard Pack", qty: parseInt(match[2]), price: 0 };
      }
      return { name: p, unit: "Standard Pack", qty: 1, price: 0 };
    });
  }
  return [];
};

const getOrderTotalItemsCount = (order, parsedList) => {
  if (parsedList && parsedList.length > 0) {
    return parsedList.reduce((sum, item) => sum + (item.qty || 1), 0);
  }
  return order.itemsCount || order.totalItems || 1;
};

const formatOrderDateTime = (order) => {
  const ts = order.timestamp || (order.createdAt ? new Date(order.createdAt).getTime() : null);
  if (!ts) return "";
  try {
    const d = new Date(ts);
    return d.toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true
    });
  } catch (e) {
    return "";
  }
};

// Global Reusable Product Card Component (~40% Shrunk Fonts for Ultra Clean Grid)
function ProductCard({ product, cart, addToCart, removeFromCart, storeOpen, wishlist = new Set(), toggleWishlist, allowAddToCart = true, className = "" }) {
  const pid = product.id || product.productId || product.name;
  const qty = cart[pid] || 0;
  const isWishlisted = wishlist instanceof Set ? wishlist.has(pid) : Array.isArray(wishlist) ? wishlist.includes(pid) : false;
  const categoryText = product.categoryLabel || product.category || "Grocery";

  const isClearance = product.isClearance || product.percentOff > 0 || (product.mrp && product.storePrice && product.mrp > product.storePrice);
  const effPrice = isClearance && product.mrp && product.percentOff ? Math.round(product.mrp * (1 - product.percentOff / 100)) : (product.storePrice || product.price || 0);
  const displayPrice = product.storePrice || product.price || effPrice;
  const discountPct = product.percentOff > 0 ? product.percentOff : (product.mrp && displayPrice && product.mrp > displayPrice ? Math.round(((product.mrp - displayPrice) / product.mrp) * 100) : 0);

  return (
    <div className={`bg-[#1c1d21] text-[#f5f2eb] rounded-xl sm:rounded-2xl shadow-lg border border-white/10 hover:border-[#dfb25e]/40 overflow-hidden flex flex-col justify-between h-full transition duration-300 relative group product-card ${className}`}>
      {/* Image Wrapper (position: relative) */}
      <div className="relative h-18 sm:h-32 max-h-[78px] sm:max-h-[130px] bg-[#141210] overflow-hidden w-full flex-shrink-0 p-1.5 sm:p-2">
        {discountPct > 0 && (
          <div className="absolute top-1 left-1 sm:top-2 sm:left-2 bg-[#e5bc69] text-[#141210] text-[7.5px] sm:text-[10px] font-black px-1.5 py-0.2 rounded-full z-10 shadow-md">
            {discountPct}% OFF
          </div>
        )}
        {toggleWishlist && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleWishlist(pid);
            }}
            className="absolute top-1 right-1 sm:top-2 sm:right-2 w-5 h-5 sm:w-8 sm:h-8 rounded-full bg-[#1c1d21]/80 border border-white/10 shadow flex items-center justify-center z-10 text-[#a8a39a] hover:text-[#e5bc69] transition cursor-pointer"
            title={isWishlisted ? "Remove from Wishlist" : "Add to Wishlist"}
          >
            <span className="material-symbols-outlined text-[10px] sm:text-sm">
              {isWishlisted ? 'favorite' : 'favorite_border'}
            </span>
          </button>
        )}
        <ProductImage
          src={resolveProductImageUrl(product)}
          alt={product.name}
          className="w-full h-full object-cover rounded-lg sm:rounded-xl opacity-80 group-hover:opacity-100 group-hover:scale-105 transition duration-500"
        />
        {/* Gold + Add button & stepper overlaid on bottom-right corner */}
        <div className="absolute bottom-[3px] right-[3px] sm:bottom-[8px] sm:right-[8px] z-10">
          {qty > 0 ? (
            <div className="flex items-center justify-between bg-[#dfb25e] border border-[#e5bc69] rounded-md sm:rounded-lg overflow-hidden shadow-sm h-5 px-1.5 space-x-0.5 sm:h-8 sm:px-3 sm:text-xs sm:space-x-1">
              <button
                onClick={(e) => { e.stopPropagation(); removeFromCart(product); }}
                className="w-3.5 sm:w-4 flex items-center justify-center text-[#141210] hover:bg-[#e5bc69] transition font-black text-[9px] sm:text-[11px] cursor-pointer"
              >
                -
              </button>
              <span className="text-[9px] sm:text-xs font-black text-[#141210] px-0.5 font-mono-num">{qty}</span>
              <button
                onClick={(e) => { e.stopPropagation(); addToCart(product); }}
                className="w-3.5 sm:w-4 flex items-center justify-center text-[#141210] hover:bg-[#e5bc69] transition font-black text-[9px] sm:text-[11px] cursor-pointer"
              >
                +
              </button>
            </div>
          ) : (
            <button
              disabled={!allowAddToCart || !storeOpen || product.stockStatus === 'OUT_OF_STOCK'}
              onClick={(e) => { e.stopPropagation(); addToCart(product); }}
              className="h-5 px-2 bg-[#dfb25e] hover:bg-[#e5bc69] disabled:bg-slate-700 disabled:text-slate-500 disabled:cursor-not-allowed text-[#141210] text-[9px] sm:h-8 sm:px-3 sm:text-xs font-black rounded-full shadow-md transition cursor-pointer flex items-center justify-center"
            >
              {allowAddToCart ? '+ Add' : 'PAUSED'}
            </button>
          )}
        </div>
      </div>

      {/* Card Body (below image) */}
      <div className="p-2 sm:p-3.5 flex flex-col flex-grow justify-between space-y-0.5 sm:space-y-1 h-full">
        <div>
          <span className="text-[7.5px] sm:text-[10px] font-black text-[#a8a39a] tracking-widest uppercase truncate block mb-0.5">
            {categoryText}
          </span>
          <h4 className="font-serif font-bold text-[10px] sm:text-sm text-[#f5f2eb] group-hover:text-[#e5bc69] transition-colors leading-tight line-clamp-2 min-h-[1.75rem] sm:min-h-[2.5rem] flex items-center" title={product.name}>
            {product.name}
          </h4>
        </div>

        {/* Weight/unit and price */}
        <div className="pt-0.5 sm:pt-1">
          <p className="text-[9px] sm:text-xs text-[#a8a39a] font-medium truncate">
            {product.unit} • <span className="font-black text-[10px] sm:text-sm text-[#e5bc69] font-mono-num">₹{displayPrice}</span> {product.mrp > displayPrice && <span className="text-[8px] sm:text-xs text-slate-500 line-through font-mono-num">₹{product.mrp}</span>}
          </p>
        </div>
      </div>
    </div>
  );
}

const ProductCardItem = ProductCard;

const normalizeCategory = (str) => {
  if (!str) return "";
  return String(str)
    .toLowerCase()
    .trim()
    .replace(/[&]/g, 'and')
    .replace(/[^a-z0-9]/g, '');
};

const matchesCategory = (productCategory, selectedCategory) => {
  if (!selectedCategory || selectedCategory === "All" || selectedCategory.toLowerCase() === "all") return true;
  const pNorm = normalizeCategory(productCategory);
  const sNorm = normalizeCategory(selectedCategory);
  return pNorm === sNorm || pNorm.includes(sNorm) || sNorm.includes(pNorm);
};

const getCategorySvgIcon = (name) => {
  const norm = (name || "").toLowerCase();
  if (norm.includes("flour") || norm.includes("chakki") || norm.includes("atta")) {
    return (
      <svg className="w-9 h-9 text-[#e5bc69]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3v18m0-18C9 5 5 8 5 12c0 4 4 8 7 9m0-21c3 2 7 5 7 9 0 4-4 8-7 9M5 12h14" />
      </svg>
    );
  }
  if (norm.includes("grocery") || norm.includes("kitchen")) {
    return (
      <svg className="w-9 h-9 text-[#e5bc69]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 100 4 2 2 0 000-4z" />
      </svg>
    );
  }
  if (norm.includes("spice") || norm.includes("masala")) {
    return (
      <svg className="w-9 h-9 text-[#ef4444]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z" />
      </svg>
    );
  }
  if (norm.includes("pulse") || norm.includes("dal") || norm.includes("rice")) {
    return (
      <svg className="w-9 h-9 text-[#f59e0b]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
      </svg>
    );
  }
  if (norm.includes("oil") || norm.includes("ghee")) {
    return (
      <svg className="w-9 h-9 text-[#e5bc69]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L5.595 15.12a2 2 0 00-1.022.547l-1.172 1.171a2 2 0 00-.586 1.414V19a2 2 0 002 2h14a2 2 0 002-2v-.879a2 2 0 00-.586-1.414l-1.172-1.171zM12 3v8" />
      </svg>
    );
  }
  if (norm.includes("dry fruit") || norm.includes("nut")) {
    return (
      <svg className="w-9 h-9 text-[#d97706]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9 9-4.03 9-9-4.03-9-9-9zm0 14a5 5 0 110-10 5 5 0 010 10z" />
      </svg>
    );
  }
  if (norm.includes("sugar") || norm.includes("jaggery") || norm.includes("salt")) {
    return (
      <svg className="w-9 h-9 text-[#38bdf8]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 12H4M12 4v16" />
      </svg>
    );
  }
  if (norm.includes("tea") || norm.includes("coffee") || norm.includes("beverage")) {
    return (
      <svg className="w-9 h-9 text-[#f97316]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18 8h1a4 4 0 010 8h-1M2 8h16v9a4 4 0 01-4 4H6a4 4 0 01-4-4V8zM6 1v3M10 1v3M14 1v3" />
      </svg>
    );
  }
  if (norm.includes("snack") || norm.includes("namkeen")) {
    return (
      <svg className="w-9 h-9 text-[#facc15]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 2a10 10 0 100 20 10 10 0 000-20zm0 14a4 4 0 110-8 4 4 0 010 8z" />
      </svg>
    );
  }
  if (norm.includes("personal") || norm.includes("household") || norm.includes("care")) {
    return (
      <svg className="w-9 h-9 text-[#34d399]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
      </svg>
    );
  }
  return (
    <svg className="w-9 h-9 text-[#e5bc69]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
    </svg>
  );
};

const SHOP_CATEGORIES = [
  {
    id: "cat_1",
    name: "Flour Mill & Chakki",
    image: "https://img.icons8.com/color/96/wheat.png"
  },
  {
    id: "cat_2",
    name: "Grocery & Kitchen",
    image: "https://img.icons8.com/color/96/shopping-basket.png"
  },
  {
    id: "cat_3",
    name: "Spices & Masalas",
    image: "https://img.icons8.com/color/96/chili-pepper.png"
  },
  {
    id: "cat_4",
    name: "Pulses, Dals & Rice",
    image: "https://img.icons8.com/color/96/rice-bowl.png"
  },
  {
    id: "cat_5",
    name: "Edible Oils & Ghee",
    image: "https://img.icons8.com/color/96/olive-oil.png"
  },
  {
    id: "cat_6",
    name: "Dry Fruits & Nuts",
    image: "https://img.icons8.com/color/96/almond.png"
  },
  {
    id: "cat_7",
    name: "Sugar, Jaggery & Salt",
    image: "https://img.icons8.com/color/96/sugar-cube.png"
  },
  {
    id: "cat_8",
    name: "Tea, Coffee & Beverages",
    image: "https://img.icons8.com/color/96/tea-cup.png"
  },
  {
    id: "cat_9",
    name: "Snacks & Namkeen",
    image: "https://img.icons8.com/color/96/popcorn.png"
  },
  {
    id: "cat_10",
    name: "Personal Care & Household",
    image: "https://img.icons8.com/color/96/soap.png"
  }
];

function App() {
  // Primary State Initialization
  const [profileName, setProfileName] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profileAddress, setProfileAddress] = useState("");
  const [isUserDataLoaded, setIsUserDataLoaded] = useState(false);
  const isUserDataLoadedRef = useRef(false);
  const [user, setUser] = useState(null);
  const [currentTab, setCurrentTab] = useState('home'); // home, catalog, cart, orders
  const [expressPickupItemIds, setExpressPickupItemIds] = useState([]);
  const [homeSections, setHomeSections] = useState([]);
  const [offerBanners, setOfferBanners] = useState([]);
  const [storeOpen, setStoreOpen] = useState(true);
  const [allowAddToCart, setAllowAddToCart] = useState(true);
  const [shopLocation, setShopLocation] = useState(STORE_LOCATION_DEFAULT);
  const [floatingAd, setFloatingAd] = useState(null);
  const [showFloatingAdModal, setShowFloatingAdModal] = useState(true);
  const [heroBanner, setHeroBanner] = useState({
    title: "Premium Quality Masalas & Freshly Ground Flour",
    subtitle: "Freshly milled flours & authentic whole spices • Counter pickup daily 7 AM – 9 PM.",
    badgeText: "EXPRESS PICKUP IN 30 MINS • Zero waiting"
  });
  const [products, setProducts] = useState(INITIAL_PRODUCTS);
  const [coupons, setCoupons] = useState(INITIAL_COUPONS);
  const [orders, setOrders] = useState([]);
  const [cart, setCart] = useState({}); // { productId: qty }
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 450);
    return () => clearTimeout(timer);
  }, []);

  const [dismissedNotifications, setDismissedNotifications] = useState(() => {
    try {
      const saved = localStorage.getItem("dismissed_order_notifications");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const dismissNotification = (key) => {
    const newSet = [...new Set([...dismissedNotifications, key])];
    setDismissedNotifications(newSet);
    try {
      localStorage.setItem("dismissed_order_notifications", JSON.stringify(newSet));
    } catch (_e) {}
  };

  const latestOrder = useMemo(() => {
    if (!orders || orders.length === 0) return null;
    return orders[0];
  }, [orders]);

  const activeNotification = useMemo(() => {
    if (!latestOrder) return null;
    const key = `${latestOrder.id || latestOrder.orderId}_${latestOrder.status}`;
    const isTerminal = latestOrder.isCancelled || String(latestOrder.status).toLowerCase() === 'cancelled' || String(latestOrder.status).toLowerCase() === 'delivered';
    if (isTerminal) {
      if (dismissedNotifications.includes(key)) return null;
      return latestOrder;
    }
    return latestOrder;
  }, [latestOrder, dismissedNotifications]);

  useEffect(() => {
    if (!activeNotification) return;
    const key = `${activeNotification.id || activeNotification.orderId}_${activeNotification.status}`;
    const isTerminal = activeNotification.isCancelled || String(activeNotification.status).toLowerCase() === 'cancelled' || String(activeNotification.status).toLowerCase() === 'delivered';
    if (isTerminal) {
      const timer = setTimeout(() => {
        dismissNotification(key);
      }, 4500);
      return () => clearTimeout(timer);
    }
  }, [activeNotification]);

  const [catalogSortOption, setCatalogSortOption] = useState("default");
  const [onlyClearance, setOnlyClearance] = useState(false);

  const [modifyingOrder, setModifyingOrder] = useState(null);
  const [cancellingOrder, setCancellingOrder] = useState(null);
  const [selectedReasonType, setSelectedReasonType] = useState("");
  const [cancelReasonInput, setCancelReasonInput] = useState("");

  const userPreseededReasons = [
    "Ordered by mistake",
    "Want to change items/quantity",
    "Pickup/delivery timing issue",
    "Found better price/offer",
    "Other (Enter custom reason)"
  ];

  const adminPreseededReasons = [
    "Item out of stock",
    "Flour mill / counter closed",
    "Customer requested cancellation",
    "Duplicate order",
    "Other (Enter custom reason)"
  ];

  const handleSaveModifiedOrder = async (updatedOrder, modifiedItemsList) => {
    try {
      const newTotalQty = modifiedItemsList.reduce((sum, item) => sum + Number(item.qty || 1), 0);
      const subtotal = modifiedItemsList.reduce((sum, item) => sum + (Number(item.price || item.storePrice || 100) * Number(item.qty || 1)), 0);
      const discount = updatedOrder.discountAmount || 0;
      const finalTotal = Math.max(50, Math.round(subtotal - discount));
      const mrpTotal = Math.round(finalTotal * 1.2);
      const savings = mrpTotal - finalTotal;

      const cleanItemsList = modifiedItemsList.map(item => ({
        name: String(item.name || "Item"),
        unit: String(item.unit || "Pack"),
        qty: Number(item.qty || 1),
        price: Number(item.price || item.storePrice || 0)
      }));

      const updated = {
        ...updatedOrder,
        itemsList: cleanItemsList,
        itemsCount: newTotalQty,
        mrpAmount: mrpTotal,
        discountAmount: savings,
        totalAmount: finalTotal,
        finalTotal: finalTotal,
        itemsSummary: cleanItemsList.map(i => `${i.name} (${i.qty})`).join(", ")
      };

      const orderIdStr = updated.orderId || updated.id;
      await setDoc(doc(db, "shiv_shakti_orders", orderIdStr), sanitizeForFirestore(updated), { merge: true });
      showToast(`Order #${orderIdStr} modified successfully!`);
      setModifyingOrder(null);
    } catch (e) {
      console.error("Modify order error:", e);
      showToast("Failed to modify order: " + (e?.message || "Please try again."));
    }
  };

  const handleConfirmCancelOrder = async (orderToCancel, reason) => {
    try {
      const orderIdStr = orderToCancel.orderId || orderToCancel.id;
      const updated = {
        ...orderToCancel,
        status: "Cancelled",
        isCancelled: true,
        cancellationReason: reason,
        cancelledBy: isAdmin ? "admin" : "user",
        cancelledAt: Date.now()
      };
      await setDoc(doc(db, "shiv_shakti_orders", orderIdStr), sanitizeForFirestore(updated), { merge: true });
      showToast(`Order #${orderIdStr} cancelled successfully.`);
      setCancellingOrder(null);
      setSelectedReasonType("");
      setCancelReasonInput("");
    } catch (e) {
      console.error("Cancel order error:", e);
      showToast("Failed to cancel order: " + (e?.message || "Please try again."));
    }
  };

  // Lock outer document scrolling when Catalog view is active
  useEffect(() => {
    try {
      localStorage.removeItem("categories");
      localStorage.removeItem("shop_categories");
      localStorage.removeItem("shiv_shakti_categories");
    } catch (_e) {}

    if (currentTab === 'catalog') {
      document.documentElement.classList.add('catalog-active');
      document.body.classList.add('catalog-active');
    } else {
      document.documentElement.classList.remove('catalog-active');
      document.body.classList.remove('catalog-active');
    }
    return () => {
      document.documentElement.classList.remove('catalog-active');
      document.body.classList.remove('catalog-active');
    };
  }, [currentTab]);

  // Hero 3D Ads Carousel state
  const [adIndex, setAdIndex] = useState(0);
  const adCards = useMemo(() => {
    let items = [];
    const prods = Array.isArray(products) ? products : [];
    const pickupIds = Array.isArray(expressPickupItemIds) ? expressPickupItemIds : [];
    if (pickupIds.length > 0) {
      items = pickupIds.map(id => prods.find(p => p && (
        String(p.id).trim() === String(id).trim() ||
        String(p.productId || '').trim() === String(id).trim() ||
        (p.name && p.name.trim().toLowerCase() === String(id).trim().toLowerCase())
      ))).filter(Boolean);
    }
    if (items.length === 0) {
      items = prods.slice(0, 3);
    }
    return items.map(p => ({
      id: p.id || p.productId || "item",
      category: p.category || "Store Pick",
      title: p.name || "Store Special",
      pack: p.unit || "1 kg",
      mrp: p.mrp || 0,
      price: p.storePrice || 0,
      discount: (p.mrp && p.storePrice && p.mrp > p.storePrice) ? `${Math.round(((p.mrp - p.storePrice) / p.mrp) * 100)}% OFF` : (p.percentOff ? `${p.percentOff}% OFF` : ''),
      img: resolveProductImageUrl(p)
    }));
  }, [expressPickupItemIds, products]);

  useEffect(() => {
    if (adCards.length === 0) {
      setAdIndex(0);
      return;
    }
    setAdIndex(prev => (prev >= adCards.length ? 0 : prev));
    const timer = setInterval(() => {
      setAdIndex(prev => {
        if (adCards.length === 0) return 0;
        return prev >= adCards.length ? 0 : (prev + 1) % adCards.length;
      });
    }, 3500);
    return () => clearInterval(timer);
  }, [adCards.length]);

  // Auto-scroll coupons row
  const [isCouponHovered, setIsCouponHovered] = useState(false);
  useEffect(() => {
    const interval = setInterval(() => {
      if (!isCouponHovered) {
        const el = document.getElementById('coupon-scroll-container');
        if (el) {
          if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 10) {
            el.scrollTo({ left: 0, behavior: 'smooth' });
          } else {
            el.scrollBy({ left: 180, behavior: 'smooth' });
          }
        }
      }
    }, 4000);
    return () => clearInterval(interval);
  }, [isCouponHovered]);

  // Modals & User state
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authError, setAuthError] = useState("");
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const isGoogleLoadingRef = useRef(false);
  const [pendingCheckoutAction, setPendingCheckoutAction] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [wishlist, setWishlist] = useState(new Set());
  const [wishlistModalOpen, setWishlistModalOpen] = useState(false);
  const [scannedVerifyId, setScannedVerifyId] = useState(null);
  const [registeredUsers, setRegisteredUsers] = useState([]);
  const [adminPanelModalOpen, setAdminPanelModalOpen] = useState(false);
  const [adminActiveTab, setAdminActiveTab] = useState('users');
  const [termsModalOpen, setTermsModalOpen] = useState(false);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);

  const saveHomeSectionsToFirestore = async (sectionsList) => {
    try {
      const cleanList = sectionsList.map((sec, idx) => ({
        id: String(sec.id || `sec_${Date.now()}_${idx}`),
        title: String(sec.title || "Section"),
        type: String(sec.type || "ITEM"),
        contentIds: Array.isArray(sec.contentIds) ? sec.contentIds.map(String) : [],
        position: Number(sec.position !== undefined ? sec.position : idx),
        isActive: Boolean(sec.isActive !== false)
      }));
      await setDoc(doc(db, "shiv_shakti_config", "home_sections"), { sections: cleanList }, { merge: true });
      showToast("Home page sections saved!");
    } catch (err) {
      console.error("Save sections error:", err);
      showToast("Failed to save sections.");
    }
  };

  useEffect(() => {
    if (!db) return;
    const unsubscribe = onSnapshot(collection(db, "users"), (snapshot) => {
      const users = [];
      snapshot.forEach((doc) => {
        users.push({ id: doc.id, ...doc.data() });
      });
      setRegisteredUsers(users);
    }, (err) => {
      console.error("Error listening to users collection:", err);
    });
    return () => unsubscribe();
  }, [db]);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const vId = params.get("verifyId") || params.get("orderId");
      if (vId) {
        setScannedVerifyId(vId);
      }
    } catch (_e) {}
  }, []);

  const isAdmin = false;

  const toggleWishlist = (productId) => {
    if (!user) {
      showToast("Please login to add items to cart or wishlist");
      openAuthModal("Please login to add items to cart or wishlist");
      return;
    }
    if (!productId) return;
    setWishlist(prev => {
      const next = new Set(prev);
      if (next.has(productId)) {
        next.delete(productId);
        showToast("Removed from Wishlist");
      } else {
        next.add(productId);
        showToast("Saved to Wishlist ❤️");
      }
      const wishlistArray = Array.from(next).map(String);
      if (user && user.uid && (isUserDataLoaded || isUserDataLoadedRef.current)) {
        saveWishlistToFirestore(wishlistArray, user.uid);
      }
      return next;
    });
  };

  const scannedOrder = useMemo(() => {
    if (!scannedVerifyId) return null;
    return orders.find(o => (o.orderId && o.orderId === scannedVerifyId) || (o.id && o.id === scannedVerifyId));
  }, [scannedVerifyId, orders]);

  // Checkout & Coupon Form state
  const [selectedSlot, setSelectedSlot] = useState(PICKUP_SLOTS[0]);
  const [orderNotes, setOrderNotes] = useState("");
  const [appliedCouponCode, setAppliedCouponCode] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [couponSuccess, setCouponSuccess] = useState("");
  const [couponError, setCouponError] = useState("");
  const [showAllCoupons, setShowAllCoupons] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [expandedOrderId, setExpandedOrderId] = useState(null);
  const [adminTab, setAdminTab] = useState('users');
  const [authPromptMessage, setAuthPromptMessage] = useState("Sign in or create an account for fast store pickup");

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3000);
  };

  const openAuthModal = (customMsg = "Sign in or create an account for fast store pickup") => {
    setAuthError("");
    setAuthPromptMessage(customMsg);
    isGoogleLoadingRef.current = false;
    setIsGoogleLoading(false);
    setAuthModalOpen(true);
  };

  // Safety timer to clear loading state if Google Popup hangs
  useEffect(() => {
    let safetyTimer = null;
    if (isGoogleLoading) {
      safetyTimer = setTimeout(() => {
        setIsGoogleLoading(false);
        isGoogleLoadingRef.current = false;
      }, 15000);
    }
    return () => {
      if (safetyTimer) clearTimeout(safetyTimer);
    };
  }, [isGoogleLoading]);

  const getDeterministicUserId = (uid, email, phone) => {
    if (uid && uid !== "u_guest") return uid;
    if (email && email.trim()) {
      const normEmail = email.trim().toLowerCase();
      return `email_${normEmail}`;
    }
    if (phone && phone.trim()) {
      const normPhone = phone.trim().replace(/\D/g, "");
      if (normPhone) return `mobile_${normPhone}`;
    }
    return `user_${Date.now()}`;
  };

  // Synchronize User Profile to Both Firestore User Collections for Android App Cross-Platform Harmony
  const syncUserProfileToFirestore = async (uid, name, email, phone, authProvider = "email") => {
    const docId = getDeterministicUserId(uid, email, phone);
    const normEmail = email ? email.trim().toLowerCase() : "";
    const normPhone = phone ? phone.trim().replace(/\D/g, "") : "";
    const role = (normEmail.includes("admin") || normEmail === "pss809352@gmail.com" || normEmail === "admin@shivshakti.store") ? "admin" : "customer";

    const userMap = {
      userId: docId,
      id: docId,
      uid: uid || docId,
      name: name || "Valued Customer",
      email: normEmail,
      mobile: normPhone,
      phone: normPhone,
      authProvider: authProvider,
      role: role,
      registeredTimestamp: Date.now(),
      updatedAt: new Date().toISOString(),
      lastLoginAt: Date.now()
    };

    try {
      await setDoc(doc(db, "shiv_shakti_users", docId), userMap, { merge: true });
      await setDoc(doc(db, "users", docId), userMap, { merge: true });
    } catch (e) {
      console.error("Firestore user profile sync error:", e);
    }
  };

  // Handle Redirect Result on Mount for Google Sign-In Fallback
  useEffect(() => {
    getRedirectResult(auth)
      .then((result) => {
        if (result && result.user) {
          const currentUser = result.user;
          setUser(currentUser);
          const nameToSave = currentUser.displayName || "Valued Customer";
          setProfileName(nameToSave);
          setAuthModalOpen(false);
          showToast("Signed in with Google!");

          if (pendingCheckoutAction) {
            setPendingCheckoutAction(false);
            executePlaceOrder();
          }

          // Asynchronous background profile sync
          syncUserProfileToFirestore(
            currentUser.uid,
            nameToSave,
            currentUser.email || "",
            profilePhone,
            "google"
          ).catch(e => console.warn("Background user sync notice:", e));
        }
      })
      .catch((err) => {
        if (err.code !== 'auth/popup-closed-by-user' && err.code !== 'auth/cancelled-popup-request') {
          console.warn("Redirect Sign-In result:", err);
        }
      });
  }, []);

  // Auth State Listener & Realtime Sync for Profile, Cart, and Wishlist under users/{uid}
  useEffect(() => {
    let unsubUserDoc = () => {};

    const unsubscribeAuth = auth.onAuthStateChanged((currentUser) => {
      setUser(currentUser);
      unsubUserDoc();

      if (currentUser && currentUser.uid) {
        setIsUserDataLoaded(false);
        isUserDataLoadedRef.current = false;

        unsubUserDoc = onSnapshot(doc(db, "users", currentUser.uid), (snapshot) => {
          if (snapshot.exists()) {
            const data = snapshot.data();

            // 1. Profile Hydration
            const profileObj = data.profile || {};
            const nameToSet = profileObj.fullName || data.name || currentUser.displayName || "";
            const phoneToSet = profileObj.phone || data.phone || data.mobile || "";
            const addressToSet = profileObj.address || data.address || "";
            if (nameToSet) setProfileName(nameToSet);
            if (phoneToSet) setProfilePhone(phoneToSet);
            if (addressToSet) setProfileAddress(addressToSet);

            // 2. Cart Hydration
            let loadedCart = {};
            if (data.cart && typeof data.cart === 'object') {
              if (Array.isArray(data.cart)) {
                data.cart.forEach(item => {
                  if (item && item.id && item.qty > 0) loadedCart[item.id] = item.qty;
                });
              } else {
                loadedCart = data.cart;
              }
            } else if (data.cartMap && typeof data.cartMap === 'object') {
              loadedCart = data.cartMap;
            }
            if (Object.keys(loadedCart).length > 0 || isUserDataLoadedRef.current) {
              setCart(loadedCart);
            }

            // 3. Wishlist Hydration
            let loadedWishlist = new Set();
            if (Array.isArray(data.wishlist)) {
              loadedWishlist = new Set(data.wishlist.map(String));
            } else if (data.wishlist && typeof data.wishlist === 'object') {
              loadedWishlist = new Set(Object.keys(data.wishlist).map(String));
            }
            setWishlist(loadedWishlist);

          } else {
            if (currentUser.displayName) setProfileName(currentUser.displayName);
          }

          setIsUserDataLoaded(true);
          isUserDataLoadedRef.current = true;
          setIsCartHydrated(true);
        }, (err) => {
          console.warn("User document realtime snapshot error:", err);
          setIsUserDataLoaded(true);
          isUserDataLoadedRef.current = true;
          setIsCartHydrated(true);
        });

      } else {
        setIsUserDataLoaded(false);
        isUserDataLoadedRef.current = false;
        setCart({});
        setWishlist(new Set());
        setProfileName("");
        setProfilePhone("");
        setProfileAddress("");
      }
    });

    return () => {
      unsubUserDoc();
      unsubscribeAuth();
    };
  }, []);

  // Firestore Snapshot Listeners (Two-Way Android App Realtime Sync)
  useEffect(() => {
    const unsubProducts = onSnapshot(collection(db, "shiv_shakti_products"), (snapshot) => {
      const loaded = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setProducts(loaded);
    }, (err) => {
      console.log("Products snapshot error:", err);
      setProducts([]);
    });

    const unsubFloatingAd = onSnapshot(doc(db, "shiv_shakti_config", "floating_ad"), (d) => {
      if (d.exists()) {
        const data = d.data();
        if (data && (data.isActive || data.active) && (data.mediaUri || data.imageUrl)) {
          setFloatingAd({
            mediaUri: data.mediaUri || data.imageUrl || "",
            mediaType: data.mediaType || "IMAGE",
            caption: data.caption || "",
            isActive: true
          });
          setShowFloatingAdModal(true);
        } else {
          setFloatingAd(null);
        }
      } else {
        setFloatingAd(null);
      }
    }, (err) => console.log("Floating ad snapshot error:", err));

    const unsubBanners = onSnapshot(doc(db, "shiv_shakti_config", "banners"), (d) => {
      if (d.exists()) {
        const data = d.data();
        if (Array.isArray(data.banners) && data.banners.length > 0) {
          const activeList = data.banners.filter(b => b.isEnabled !== false && b.title);
          setOfferBanners(activeList);
          const active = activeList[0];
          if (active) {
            setHeroBanner({
              title: active.title || "Premium Quality Masalas & Freshly Ground Flour",
              subtitle: active.subtitle || "Freshly milled flours & authentic whole spices • Counter pickup daily 7 AM – 9 PM.",
              badgeText: active.badgeText || "EXPRESS PICKUP IN 30 MINS • Zero waiting"
            });
          }
        } else {
          setOfferBanners([]);
        }
      } else {
        setOfferBanners([]);
      }
    }, (err) => console.log("Banners snapshot error:", err));

    const unsubConfigMain = onSnapshot(doc(db, "shiv_shakti_config", "main"), (d) => {
      if (d.exists()) {
        const data = d.data();
        if (data.isStoreOpen !== undefined) setStoreOpen(data.isStoreOpen);
        if (data.storeOpen !== undefined) setStoreOpen(data.storeOpen);
        if (data.allowAddToCart !== undefined) setAllowAddToCart(data.allowAddToCart);
        if (data.shopMapsLocation) setShopLocation(data.shopMapsLocation);
        if (data.shopAddress) setShopLocation(data.shopAddress);
        if (data.expressPickupItemIds) setExpressPickupItemIds(data.expressPickupItemIds);

        if (data.bannerTitle || data.bannerSubtitle) {
          setHeroBanner(prev => ({
            title: data.bannerTitle || prev.title,
            subtitle: data.bannerSubtitle || prev.subtitle,
            badgeText: data.bannerBadgeText || prev.badgeText
          }));
        }
      }
    }, (err) => console.log("Config main snapshot error:", err));

    const unsubHomeSections = onSnapshot(doc(db, "shiv_shakti_config", "home_sections"), (d) => {
      if (d.exists()) {
        const data = d.data();
        if (data.sections) {
          const sorted = data.sections.sort((a, b) => (a.position || 0) - (b.position || 0));
          setHomeSections(sorted);
        }
      }
    }, (err) => console.log("Home sections snapshot error:", err));

    const unsubConfigSettings = onSnapshot(doc(db, "shiv_shakti_config", "store_settings"), (d) => {
      if (d.exists()) {
        const data = d.data();
        if (data.storeOpen !== undefined) setStoreOpen(data.storeOpen);
        if (data.isStoreOpen !== undefined) setStoreOpen(data.isStoreOpen);
        if (data.allowAddToCart !== undefined) setAllowAddToCart(data.allowAddToCart);
        if (data.shopAddress) setShopLocation(data.shopAddress);
        if (data.shopMapsLocation) setShopLocation(data.shopMapsLocation);
        if (data.expressPickupItemIds) setExpressPickupItemIds(data.expressPickupItemIds);
      }
    }, (err) => console.log("Config store_settings snapshot error:", err));

    const unsubCoupons = onSnapshot(collection(db, "shiv_shakti_offers"), (snapshot) => {
      if (snapshot.empty && db) {
        INITIAL_COUPONS.forEach(async (c) => {
          try {
            await setDoc(doc(db, "shiv_shakti_offers", c.id), c, { merge: true });
          } catch (_e) {}
        });
        setCoupons(INITIAL_COUPONS);
      } else {
        const loaded = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        const existingCodes = new Set(loaded.map(c => String(c.code).trim().toUpperCase()));
        const missingDefaults = INITIAL_COUPONS.filter(c => !existingCodes.has(String(c.code).trim().toUpperCase()));
        setCoupons([...loaded, ...missingDefaults]);
      }
    }, (err) => {
      console.log("Coupons snapshot error:", err);
      setCoupons(INITIAL_COUPONS);
    });

    const unsubOrders = onSnapshot(collection(db, "shiv_shakti_orders"), (snapshot) => {
      if (!snapshot.empty) {
        const loaded = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        setOrders(loaded);
      }
    }, (err) => console.log("Orders snapshot error:", err));

    return () => {
      unsubProducts();
      unsubConfigMain();
      unsubHomeSections();
      unsubConfigSettings();
      unsubCoupons();
      unsubOrders();
    };
  }, []);

  // Scoped User Orders (Sorted Chronologically: Latest First)
  const userOrders = useMemo(() => {
    if (!user) return [];
    const filtered = orders.filter(o =>
      (o.userId && o.userId === user.uid) ||
      (o.userEmail && user.email && o.userEmail.toLowerCase() === user.email.toLowerCase())
    );
    return filtered.sort((a, b) => {
      const tsA = a.timestamp || (a.createdAt ? new Date(a.createdAt).getTime() : 0) || 0;
      const tsB = b.timestamp || (b.createdAt ? new Date(b.createdAt).getTime() : 0) || 0;
      return tsB - tsA;
    });
  }, [orders, user]);

  const [isCartHydrated, setIsCartHydrated] = useState(false);

  // Realtime Cart Listener & Hydration across Web & Android App
  useEffect(() => {
    const cartDocId = user ? user.uid : getGuestCartId();
    setIsCartHydrated(false);

    // Initial Local Storage Fallback Read
    try {
      const localCartJson = localStorage.getItem(`shiv_shakti_cart_${cartDocId}`);
      if (localCartJson) {
        const parsed = JSON.parse(localCartJson);
        if (parsed && typeof parsed === 'object') {
          setCart(parsed);
        }
      }
    } catch (e) {
      console.warn("Local cart read error:", e);
    }

    const unsubCart = onSnapshot(doc(db, "shiv_shakti_carts", cartDocId), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        let loadedMap = {};
        if (data.cartMap && typeof data.cartMap === 'object') {
          loadedMap = data.cartMap;
        } else if (Array.isArray(data.items)) {
          data.items.forEach(item => {
            if (item && item.id && item.qty > 0) {
              loadedMap[item.id] = item.qty;
            }
          });
        }
        setCart(loadedMap);
        try {
          localStorage.setItem(`shiv_shakti_cart_${cartDocId}`, JSON.stringify(loadedMap));
        } catch (_) {}
      }
      setIsCartHydrated(true);
    }, (err) => {
      console.warn("Cart snapshot listener error:", err);
      setIsCartHydrated(true);
    });

    return () => unsubCart();
  }, [user?.uid]);

  // Cart operations with background Firestore & local storage persistence
  const addToCart = (product) => {
    if (!user) {
      showToast("Please login to add items to cart or wishlist");
      openAuthModal("Please login to add items to cart or wishlist");
      return;
    }
    const pid = product.id || product.productId || product.name;
    setCart(prev => {
      const updated = { ...prev, [pid]: (prev[pid] || 0) + 1 };
      const cartDocId = user ? user.uid : getGuestCartId();
      try {
        localStorage.setItem(`shiv_shakti_cart_${cartDocId}`, JSON.stringify(updated));
      } catch (_) {}
      if (user && user.uid && (isUserDataLoaded || isUserDataLoadedRef.current)) {
        saveCartToFirestore(updated, user.uid, products);
      } else if (isCartHydrated) {
        saveCartToFirestore(updated, cartDocId, products);
      }
      return updated;
    });
    showToast(`Added ${product.name} to Bag`);
  };

  const removeFromCart = (product) => {
    const pid = product.id || product.productId || product.name;
    setCart(prev => {
      const current = prev[pid] || 0;
      let updated;
      if (current <= 1) {
        updated = { ...prev };
        delete updated[pid];
      } else {
        updated = { ...prev, [pid]: current - 1 };
      }
      const cartDocId = user ? user.uid : getGuestCartId();
      try {
        localStorage.setItem(`shiv_shakti_cart_${cartDocId}`, JSON.stringify(updated));
      } catch (_) {}
      if (user && user.uid && (isUserDataLoaded || isUserDataLoadedRef.current)) {
        saveCartToFirestore(updated, user.uid, products);
      } else if (isCartHydrated) {
        saveCartToFirestore(updated, cartDocId, products);
      }
      return updated;
    });
  };

  const clearCart = () => {
    setCart({});
    const cartDocId = user ? user.uid : getGuestCartId();
    try {
      localStorage.setItem(`shiv_shakti_cart_${cartDocId}`, JSON.stringify({}));
    } catch (_) {}
    if (user && user.uid && (isUserDataLoaded || isUserDataLoadedRef.current)) {
      saveCartToFirestore({}, user.uid, products);
    } else if (isCartHydrated) {
      saveCartToFirestore({}, cartDocId, products);
    }
  };

  // Calculations
  const cartItemsList = Object.entries(cart).map(([pid, qty]) => {
    const product = products.find(p => (p.id === pid || p.productId === pid || p.name === pid)) || {
      id: pid,
      name: "Grocery Item",
      storePrice: 100,
      mrp: 120,
      unit: "1 Pack"
    };
    return { product, qty, total: product.storePrice * qty };
  });

  const cartSubtotal = cartItemsList.reduce((sum, item) => sum + item.total, 0);
  const cartItemCount = Object.values(cart).reduce((sum, q) => sum + q, 0);

  const sampleItems = Array.isArray(products) ? products : (Array.isArray(INITIAL_PRODUCTS) ? INITIAL_PRODUCTS : []);

  // Coupon Logic via Pure Deterministic Engine
  const normalizedCartItems = cartItemsList.map(ci => ({
    id: String(ci.product?.id || ci.id || ""),
    productId: String(ci.product?.id || ci.id || ""),
    name: String(ci.product?.name || ci.name || ""),
    category: String(ci.product?.category || ci.category || ""),
    subCategory: String(ci.product?.subCategory || ci.subCategory || ""),
    price: Number(ci.product?.storePrice || ci.product?.price || ci.price || 0),
    qty: Number(ci.qty || 0)
  }));

  const appliedCoupon = coupons.find(c => c.code && c.code.trim().toUpperCase() === appliedCouponCode.trim().toUpperCase());
  const evaluationResult = evaluateCoupon(appliedCoupon, normalizedCartItems);
  const discountAmount = evaluationResult.isValid ? evaluationResult.discountAmount : 0;
  const finalTotal = Math.max(0, cartSubtotal - discountAmount);

  // Auto-remove applied coupon if condition is no longer met (Step 6 Live Reactivity)
  useEffect(() => {
    if (appliedCouponCode) {
      const activeCoupon = coupons.find(c => c.code && c.code.trim().toUpperCase() === appliedCouponCode.trim().toUpperCase());
      const res = evaluateCoupon(activeCoupon, normalizedCartItems);
      if (!res.isValid) {
        setAppliedCouponCode("");
        setCouponSuccess("");
        if (res.errorMessage) {
          setCouponError(res.errorMessage);
        }
      }
    }
  }, [cart, coupons, appliedCouponCode]);

  const handleApplyCoupon = () => {
    setCouponError("");
    setCouponSuccess("");
    if (!couponInput.trim()) return;

    const matched = coupons.find(c => c.code && c.code.trim().toUpperCase() === couponInput.trim().toUpperCase());
    if (!matched) {
      setCouponError("Invalid or inactive coupon code.");
      return;
    }

    const res = evaluateCoupon(matched, normalizedCartItems);
    if (!res.isValid) {
      setCouponError(res.errorMessage || "Coupon requirements not met.");
      return;
    }

    setAppliedCouponCode(matched.code.trim().toUpperCase());
    setCouponSuccess(`Coupon ${matched.code.trim().toUpperCase()} applied successfully!`);
    setCouponInput("");
  };

  const handleSaveProfile = async () => {
    if (!user) return;
    try {
      const docId = user.uid;
      const normEmail = user.email ? user.email.trim().toLowerCase() : "";
      const normPhone = profilePhone ? profilePhone.trim().replace(/\D/g, "") : "";
      const role = (normEmail.includes("admin") || normEmail === "pss809352@gmail.com" || normEmail === "admin@shivshakti.store") ? "admin" : "customer";

      const profileObj = {
        fullName: profileName || "Valued Customer",
        phone: normPhone,
        address: profileAddress,
        updatedAt: new Date().toISOString()
      };

      const userMap = {
        userId: docId,
        id: docId,
        uid: user.uid,
        name: profileName || "Valued Customer",
        email: normEmail,
        mobile: normPhone,
        phone: normPhone,
        address: profileAddress,
        role: role,
        profile: profileObj,
        updatedAt: new Date().toISOString()
      };

      await setDoc(doc(db, "users", docId), userMap, { merge: true });
      await setDoc(doc(db, "shiv_shakti_users", docId), userMap, { merge: true });
      showToast("Profile details updated!");
      setProfileModalOpen(false);
    } catch (e) {
      console.error("Save profile error:", e);
      showToast("Failed to update profile.");
    }
  };

  const executePlaceOrder = async () => {
    if (!user || !user.uid) {
      showToast("Please sign in to place an order.");
      openAuthModal();
      return;
    }
    if (cartItemsList.length === 0) {
      showToast("Your pickup bag is empty.");
      return;
    }

    const orderId = "ORD-2026-" + Math.floor(1000 + Math.random() * 9000);
    const nowIso = new Date().toISOString();
    const nowMillis = Date.now();

    const itemsSummaryStr = cartItemsList.map(i => `${i.product.name} (${i.qty})`).join(", ");

    const rawOrder = {
      orderId: String(orderId),
      id: String(orderId),
      userId: String(user.uid),
      userEmail: String(user.email || "customer@shivshakti.store"),
      userName: String(profileName || user.displayName || "Valued Customer"),
      customerName: String(profileName || user.displayName || "Valued Customer"),
      customerContact: String(profilePhone || "Not Provided"),
      userPhone: String(profilePhone || "Not Provided"),
      customerPhone: String(profilePhone || "Not Provided"),
      customerAddress: String(profileAddress || "Direct Store Counter Pickup"),
      storeName: String(STORE_NAME),
      storeLocation: String(shopLocation || "Shiv Shakti Flour Mill and Masala Centre"),
      items: cartItemsList.map(i => ({
        id: String(i.product.id || i.product.name || "p1"),
        productId: String(i.product.id || i.product.name || "p1"),
        name: String(i.product.name || "Grocery Item"),
        unit: String(i.product.unit || "1 Pack"),
        price: Number(i.product.storePrice || 0),
        mrp: Number(i.product.mrp || i.product.storePrice || 0),
        qty: Number(i.qty || 1),
        subtotal: Number(i.total || (i.product.storePrice * i.qty) || 0),
        imageUrl: String(i.product.imageUrl || i.product.image || "")
      })),
      itemsList: cartItemsList.map(i => ({
        name: String(i.product.name || "Grocery Item"),
        unit: String(i.product.unit || "1 Pack"),
        qty: Number(i.qty || 1)
      })),
      itemsSummary: String(itemsSummaryStr || ""),
      itemsCount: Number(cartItemCount || 1),
      subtotal: Number(cartSubtotal || 0),
      mrpAmount: Number(cartSubtotal || 0),
      discount: Number(discountAmount || 0),
      discountAmount: Number(discountAmount || 0),
      totalAmount: Number(finalTotal || 0),
      couponCode: String(appliedCouponCode || ""),
      appliedCoupon: String(appliedCouponCode || ""),
      pickupSlot: String(selectedSlot || "In 30 Mins"),
      orderNotes: String(orderNotes || ""),
      status: "Order Placed",
      createdAt: nowIso,
      timestamp: nowMillis
    };

    const cleanOrderData = sanitizeForFirestore(rawOrder);

    try {
      await setDoc(doc(db, "shiv_shakti_orders", orderId), cleanOrderData);
      clearCart();
      setAppliedCouponCode("");
      setOrderNotes("");
      setExpandedOrderId(orderId);
      setCurrentTab('orders');
      showToast(`Order #${orderId} Placed! View in Orders.`);
    } catch (e) {
      console.error("Place order error details:", e?.code, e?.message, e);
      showToast("Failed to place order: " + (e?.message || "Please try again."));
    }
  };

  const handleCheckout = () => {
    if (!user) {
      setPendingCheckoutAction(true);
      openAuthModal("Please sign in to confirm your pickup order");
      return;
    }
    executePlaceOrder();
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (currentTab !== 'catalog') {
      setCurrentTab('catalog');
    }
  };

  // Email OTP Authentication Flow via Gmail SMTP Backend
  const handleSendOtp = async (e) => {
    e.preventDefault();
    setAuthError("");

    const emailStr = authEmail.trim().toLowerCase();
    const phoneStr = authPhone.trim();

    const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;

    if (!emailStr || !EMAIL_REGEX.test(emailStr)) {
      setAuthError("Please enter a valid email address.");
      return;
    }

    if (!phoneStr || !INDIAN_MOBILE_REGEX.test(phoneStr)) {
      setAuthError("Please enter a valid 10-digit Indian mobile number starting with 6-9.");
      return;
    }

    setIsOtpLoading(true);
    try {
      const response = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailStr, phone: phoneStr })
      });
      const text = await response.text();
      let data = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch (parseErr) {
        console.warn("Non-JSON response received:", text);
      }

      if (response.ok && data.success) {
        setAuthStep('otp');
        showToast("6-digit verification OTP sent to your email!");
      } else {
        setAuthError(data.message || `Failed to send OTP (Server status: ${response.status}).`);
      }
    } catch (err) {
      console.error("Send OTP error:", err);
      setAuthError("Network error sending OTP. Please ensure backend server (port 5000) is running.");
    } finally {
      setIsOtpLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setAuthError("");

    if (!authOtp || authOtp.trim().length !== 6) {
      setAuthError("Please enter the valid 6-digit OTP received via email.");
      return;
    }

    setIsOtpLoading(true);
    try {
      const response = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: authEmail.trim().toLowerCase(), otp: authOtp.trim() })
      });
      const text = await response.text();
      let data = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch (parseErr) {
        console.warn("Non-JSON response received:", text);
      }

      if (response.ok && data.success && data.user) {
        const uData = data.user;
        const fakeUser = {
          uid: uData.email,
          email: uData.email,
          displayName: uData.name,
          phoneNumber: uData.phone
        };
        setUser(fakeUser);
        setProfileName(uData.name);
        setProfilePhone(uData.phone);

        syncUserProfileToFirestore(uData.email, uData.name, uData.email, uData.phone, "email_otp")
          .catch(e => console.warn("Background user sync notice:", e));

        setAuthModalOpen(false);
        setAuthEmail("");
        setAuthPhone("");
        setAuthOtp("");
        setAuthStep('input');
        setAuthPromptMessage("Sign in or create an account for fast store pickup");

        if (pendingCheckoutAction) {
          setPendingCheckoutAction(false);
          executePlaceOrder();
        }
        showToast("Signed in successfully via Email OTP!");
      } else {
        setAuthError(data.message || `Invalid OTP (Server status: ${response.status}).`);
      }
    } catch (err) {
      console.error("Verify OTP error:", err);
      setAuthError("Network error verifying OTP. Please check backend connection.");
    } finally {
      setIsOtpLoading(false);
    }
  };

  // Fixed Google Sign-In Handler with In-Flight Guard, COOP / Popup Fallback, and Clean Cleanup
  const handleGoogleSignIn = async () => {
    if (isGoogleLoadingRef.current) return; // Synchronous ref guard against overlapping requests

    isGoogleLoadingRef.current = true;
    setIsGoogleLoading(true);
    setAuthError("");

    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });

      let res = null;
      try {
        res = await signInWithPopup(auth, provider);
      } catch (popupErr) {
        // Handle benign user popup closure or cancellation cleanly
        if (
          popupErr.code === 'auth/popup-closed-by-user' ||
          popupErr.code === 'auth/cancelled-popup-request'
        ) {
          isGoogleLoadingRef.current = false;
          setIsGoogleLoading(false);
          setAuthError("Sign-in popup closed. Please try again.");
          return;
        }

        // Fallback to redirect if browser blocks popup or window.closed/COOP issues occur
        if (
          popupErr.code === 'auth/popup-blocked' ||
          popupErr.message?.includes('Cross-Origin-Opener-Policy') ||
          popupErr.message?.includes('window.closed')
        ) {
          await signInWithRedirect(auth, provider);
          return;
        }

        throw popupErr;
      }

      if (res && res.user) {
        const currentUser = res.user;
        setUser(currentUser);

        const nameToSave = currentUser.displayName || "Valued Customer";

        // ⚡ INSTANT NON-BLOCKING UI UPDATE
        setProfileName(nameToSave);
        setAuthModalOpen(false);

        if (pendingCheckoutAction) {
          setPendingCheckoutAction(false);
          executePlaceOrder();
        }
        showToast("Signed in with Google!");

        // 🚀 ASYNCHRONOUS BACKGROUND FIRESTORE USER SYNC
        syncUserProfileToFirestore(
          currentUser.uid,
          nameToSave,
          currentUser.email || "",
          profilePhone,
          "google"
        ).catch(e => console.warn("Background user sync notice:", e));
      }
    } catch (err) {
      if (
        err.code !== 'auth/popup-closed-by-user' &&
        err.code !== 'auth/cancelled-popup-request'
      ) {
        console.warn("Google Sign-In notice:", err);
        if (err.code === 'auth/unauthorized-domain') {
          setAuthError("This domain is not authorized in Firebase Console. Please add localhost in Authorized Domains.");
        } else {
          setAuthError(err.message || "Google Sign-In failed. Please try again.");
        }
      }
    } finally {
      isGoogleLoadingRef.current = false;
      setIsGoogleLoading(false);
    }
  };

  const handleLogout = async () => {
    setIsUserDataLoaded(false);
    isUserDataLoadedRef.current = false;
    await signOut(auth);
    setUser(null);
    setProfileName("");
    setProfilePhone("");
    setProfileAddress("");
    setCart({});
    setWishlist(new Set());
    setUserMenuOpen(false);
    setCurrentTab('home');
    showToast("Logged out successfully");
  };

  // Avatar initial letter (only when user is signed in)
  const avatarInitial = (user && profileName?.trim())
    ? profileName.trim()[0].toUpperCase()
    : (user && user.displayName?.trim())
    ? user.displayName.trim()[0].toUpperCase()
    : (user && user.email?.trim())
    ? user.email.trim()[0].toUpperCase()
    : null;

  // Filtered Products for Catalog & Live Search
  const getFilteredProducts = () => {
    let result = products;

    if (selectedCategory && selectedCategory !== "All" && selectedCategory.toLowerCase() !== "all") {
      result = result.filter(p => matchesCategory(p.category || p.categoryName || p.categoryId, selectedCategory));
    }

    if (searchQuery && searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter(p => {
        const nameMatch = p.name ? p.name.toLowerCase().includes(q) : false;
        const catMatch = p.category ? p.category.toLowerCase().includes(q) : false;
        const subCatMatch = p.subCategory ? p.subCategory.toLowerCase().includes(q) : false;
        const unitMatch = p.unit ? p.unit.toLowerCase().includes(q) : false;
        return nameMatch || catMatch || subCatMatch || unitMatch;
      });
    }

    if (onlyClearance) {
      result = result.filter(p => p.isClearance || p.percentOff >= 10);
    }

    if (catalogSortOption === "price_asc") {
      result = [...result].sort((a, b) => a.storePrice - b.storePrice);
    } else if (catalogSortOption === "price_desc") {
      result = [...result].sort((a, b) => b.storePrice - a.storePrice);
    } else if (catalogSortOption === "discount") {
      result = [...result].sort((a, b) => (b.percentOff || 0) - (a.percentOff || 0));
    }

    return result;
  };

  const filteredCatalogProducts = getFilteredProducts();

  return (
    <div className={`min-h-screen flex flex-col bg-[#141210] text-[#f5f2eb] overflow-x-hidden font-instrument ${
      currentTab === 'catalog' ? 'h-[100dvh] max-h-[100dvh] overflow-hidden' : ''
    }`}>
      {/* Top Gold Progress Bar on Refresh/Route Sync */}
      <div
        className={`fixed top-0 left-0 right-0 z-50 h-[2px] bg-gradient-to-r from-[#dfb25e] via-[#f7e08b] to-[#dfb25e] transition-all duration-500 ease-out ${
          isLoading ? 'w-2/3 opacity-100' : 'w-full opacity-0 pointer-events-none'
        }`}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-16 right-4 z-50 bg-[#1c1d21] text-[#f5f2eb] px-4 py-2.5 rounded-2xl shadow-2xl text-xs font-extrabold flex items-center space-x-2 border border-[#dfb25e]/40 animate-bounce">
          <span className="material-symbols-outlined text-[#e5bc69] text-lg">check_circle</span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Gold Announcement Strip */}
      <div
        className="w-full text-[#141210] py-1.5 px-4 text-center text-xs font-extrabold tracking-widest uppercase flex-shrink-0 z-50"
        style={{ background: 'linear-gradient(90deg, #b88937 0%, #e5bc69 50%, #b78735 100%)' }}
      >
        FREE COUNTER PICKUP DAILY 7 AM – 9 PM | CALL +91 99999 99999
      </div>

      {/* 1. PRIMARY BRAND BAR (Premium Dark & Metallic Gold) */}
      <header className="bg-[#18191c] border-b border-white/10 text-[#f5f2eb] shadow-2xl sticky top-0 z-50 flex-shrink-0 w-full">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 md:px-8 py-2.5 flex items-center justify-between gap-4">
          {/* Store Identity with Project logo.png */}
          <div className="flex items-center space-x-3 min-w-0 cursor-pointer" onClick={() => setCurrentTab('home')}>
            <div className="w-9 h-9 rounded-full bg-white p-0.5 flex items-center justify-center overflow-hidden shadow-2xs flex-shrink-0">
              <img src="/logo.png" alt="Shiv Shakti Logo" className="w-full h-full object-contain" />
            </div>
            <div className="min-w-0 overflow-visible max-w-[210px] sm:max-w-xs">
              <h1 className="font-serif font-extrabold text-[11px] sm:text-xs md:text-sm leading-snug tracking-wide text-[#e5bc69] line-clamp-2 overflow-visible" title={STORE_NAME}>
                {STORE_NAME}
              </h1>
              <p className="text-[7.5px] sm:text-[8.5px] text-[#a8a39a] uppercase tracking-widest truncate mt-0.5">
                Fresh Chakki Milled & Pure Spices
              </p>
            </div>
          </div>

          {/* Clean Dark & Gold Search Bar in Header */}
          <form onSubmit={handleSearchSubmit} className="relative flex items-center flex-1 max-w-md hidden sm:flex bg-[#141210] rounded-full border border-white/10 focus-within:border-[#e5bc69]/60 shadow-inner overflow-hidden px-1">
            <span className="material-symbols-outlined inline-flex items-center justify-center text-[#a8a39a] text-base pl-2.5 leading-none">search</span>
            <input
              type="text"
              placeholder="Search atta, dal, spices, pack size..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-transparent px-2.5 py-1 focus:outline-none text-xs text-[#f5f2eb] placeholder-[#a8a39a]"
            />
            <div className="flex items-center space-x-1 pr-1">
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="text-[#a8a39a] hover:text-[#f5f2eb] text-xs px-1 font-bold inline-flex items-center justify-center"
                  title="Clear Search"
                >
                  ✕
                </button>
              )}
              <button
                type="submit"
                className="p-1.5 rounded-full bg-[#dfb25e] hover:bg-[#e5bc69] text-[#141210] font-bold transition shadow-2xs inline-flex items-center justify-center cursor-pointer"
                title="Search"
              >
                <span className="material-symbols-outlined text-xs inline-flex items-center justify-center leading-none">search</span>
              </button>
            </div>
          </form>

          {/* Right Actions (Profile & Desktop Nav) */}
          <div className="flex items-center space-x-4">
            <nav className="hidden md:flex items-center space-x-5 text-xs font-extrabold" aria-label="Desktop Navigation">
              <button onClick={() => setCurrentTab('home')} className={`hover:text-[#e5bc69] transition cursor-pointer ${currentTab === 'home' ? 'text-[#e5bc69] underline underline-offset-4' : 'text-[#a8a39a]'}`}>Home</button>
              <button onClick={() => setCurrentTab('catalog')} className={`hover:text-[#e5bc69] transition cursor-pointer ${currentTab === 'catalog' ? 'text-[#e5bc69] underline underline-offset-4' : 'text-[#a8a39a]'}`}>Catalog</button>
              <button onClick={() => setCurrentTab('cart')} className={`hover:text-[#e5bc69] transition relative cursor-pointer flex items-center space-x-1 ${currentTab === 'cart' ? 'text-[#e5bc69] underline underline-offset-4' : 'text-[#a8a39a]'}`}>
                <span>Bag</span>
                {cartItemCount > 0 && <span className="bg-[#e5bc69] text-[#141210] text-[9px] px-1.5 py-0.2 rounded-full font-mono-num font-bold">{cartItemCount}</span>}
              </button>
              <button onClick={() => setCurrentTab('orders')} className={`hover:text-[#e5bc69] transition cursor-pointer ${currentTab === 'orders' ? 'text-[#e5bc69] underline underline-offset-4' : 'text-[#a8a39a]'}`}>Orders</button>
            </nav>

            {/* Profile Avatar Button */}
            <div className="relative flex-shrink-0">
              <button
                onClick={() => {
                  if (user) {
                    setUserMenuOpen(!userMenuOpen);
                  } else {
                    setPendingCheckoutAction(false);
                    openAuthModal();
                  }
                }}
                className="w-8 h-8 rounded-full bg-[#1c1d21] text-[#e5bc69] border border-[#dfb25e]/40 font-extrabold text-xs flex items-center justify-center shadow cursor-pointer hover:border-[#e5bc69]"
                title={user ? "Account Menu" : "Login"}
                aria-label={user ? "Account Menu" : "Login"}
              >
                {user && avatarInitial ? (
                  <span>{avatarInitial}</span>
                ) : (
                  <span className="material-symbols-outlined text-base">person</span>
                )}
              </button>

              {userMenuOpen && user && (
                <div className="absolute right-0 mt-1.5 w-52 bg-[#1c1d21] rounded-2xl shadow-2xl border border-white/10 py-2 text-[#f5f2eb] z-50">
                  <div className="px-4 py-2 border-b border-white/10">
                    <p className="text-xs font-bold text-[#f5f2eb] truncate">{profileName || user.displayName || "User"}</p>
                    <p className="text-[10px] text-[#a8a39a] truncate">{user.email}</p>
                  </div>
                  <button
                    onClick={() => { setUserMenuOpen(false); setProfileModalOpen(true); }}
                    className="w-full text-left px-4 py-2 text-xs font-semibold hover:bg-white/5 flex items-center space-x-2 text-[#f5f2eb] cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[#e5bc69] text-base">person</span>
                    <span>Profile</span>
                  </button>
                  <button
                    onClick={() => { setUserMenuOpen(false); setWishlistModalOpen(true); }}
                    className="w-full text-left px-4 py-2 text-xs font-semibold hover:bg-white/5 flex items-center space-x-2 text-[#f5f2eb] cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-rose-500 text-base">favorite</span>
                    <span>Wishlist ({wishlist.size})</span>
                  </button>

                  <button
                    onClick={() => { setUserMenuOpen(false); handleLogout(); }}
                    className="w-full text-left px-4 py-2 text-xs font-semibold hover:bg-rose-50 flex items-center space-x-2 text-rose-600 border-t border-slate-100 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-base">logout</span>
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Store Closed Warning Banner */}
      {!storeOpen && (
        <div className="bg-rose-600 text-white px-4 py-2 text-center text-xs font-medium flex items-center justify-center space-x-2 flex-shrink-0">
          <span className="material-symbols-outlined text-base">warning</span>
          <span>Store is currently CLOSED. New pickup orders are temporarily disabled.</span>
        </div>
      )}

      {/* Main Container */}
      <main className={`flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 md:px-8 py-4 overflow-x-hidden ${
        currentTab === 'catalog' ? 'min-h-0 h-full flex flex-col overflow-hidden pb-0' : 'pb-24 md:pb-8'
      }`}>
        {/* HOME TAB */}
        {currentTab === 'home' && (
          isLoading ? (
            <div className="space-y-4 animate-pulse">
              {/* Skeleton Hero Banner */}
              <div className="bg-[#141210] p-6 sm:p-8 rounded-3xl border border-[#dfb25e]/30 h-64 shimmer-effect flex flex-col justify-center space-y-4">
                <div className="h-4 w-32 bg-white/10 rounded-full"></div>
                <div className="h-8 w-3/4 bg-white/15 rounded-xl"></div>
                <div className="h-4 w-1/2 bg-white/10 rounded-lg"></div>
              </div>

              {/* Skeleton Shop by Category */}
              <div className="w-full">
                <div className="flex items-center justify-between mb-4">
                  <div className="h-4 w-36 bg-white/10 rounded"></div>
                  <div className="h-4 w-16 bg-white/10 rounded"></div>
                </div>
                <div className="flex flex-nowrap overflow-x-auto gap-3 sm:gap-4 pb-2 no-scrollbar w-full">
                  {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
                    <div key={i} className="bg-[#171717] p-3 rounded-2xl border border-[#242424] flex flex-col items-center justify-between h-[150px] shrink-0 w-[116px] sm:w-[132px]">
                      <div className="w-20 h-20 rounded-full bg-white/10 shimmer-effect"></div>
                      <div className="h-3 w-16 bg-white/10 rounded"></div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Skeleton Active Store Offers & Coupons */}
              <div className="w-full">
                <div className="h-4 w-48 bg-white/10 rounded mb-3"></div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="h-24 rounded-full bg-[#1c1d21] border border-white/15 shimmer-effect"></div>
                  <div className="h-24 rounded-full bg-[#1c1d21] border border-white/15 shimmer-effect"></div>
                </div>
              </div>

              {/* Skeleton Featured & Clearance Specials */}
              <div className="w-full">
                <div className="flex items-center justify-between mb-3">
                  <div className="h-4 w-48 bg-white/10 rounded"></div>
                </div>
                <div className="product-grid">
                  {[1, 2, 3, 4, 5, 6].map(i => (
                    <div key={i} className="bg-[#1c1d21] rounded-2xl p-3 border border-white/5 h-64 shimmer-effect flex flex-col justify-between">
                      <div className="w-full h-32 bg-white/10 rounded-xl"></div>
                      <div className="space-y-2 mt-2">
                        <div className="h-3 w-3/4 bg-white/10 rounded"></div>
                        <div className="h-3 w-1/2 bg-white/10 rounded"></div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4 transition-all duration-300 ease-out opacity-100 translate-y-0">
            {/* Interactive Search Bar Form (Mobile only < sm) */}
            <form onSubmit={handleSearchSubmit} className="relative flex items-center sm:hidden mb-2 bg-[#1c1d21] rounded-2xl border border-white/10 focus-within:border-[#e5bc69] shadow-xs overflow-hidden px-1.5 py-0.5">
              <span className="material-symbols-outlined inline-flex items-center justify-center text-slate-400 text-lg pl-2 leading-none">search</span>
              <input
                type="text"
                placeholder="Search atta, dal, spices, pack size..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-transparent px-2.5 py-1 focus:outline-none text-xs text-[#f5f2eb] placeholder-[#a8a39a]"
              />
              <div className="flex items-center space-x-1 pr-1">
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="text-[#a8a39a] hover:text-[#f5f2eb] text-xs px-1 font-bold inline-flex items-center justify-center"
                    title="Clear Search"
                  >
                    ✕
                  </button>
                )}
                <button
                  type="submit"
                  className="p-1.5 rounded-xl bg-[#dfb25e] hover:bg-[#e5bc69] text-[#141210] font-bold transition shadow-2xs inline-flex items-center justify-center cursor-pointer"
                  title="Search"
                >
                  <span className="material-symbols-outlined text-sm inline-flex items-center justify-center leading-none">search</span>
                </button>
              </div>
            </form>

            {/* Hero Card Banner (Express Pickup - Dark Obsidian & Metallic Gold) */}
            <section className="hero-banner bg-[url('/hero-bg.webp')] bg-cover bg-right bg-no-repeat relative overflow-hidden text-[#f5f2eb] p-6 sm:p-8 rounded-3xl shadow-2xl border border-[#dfb25e]/45">
              <div className="absolute inset-0 bg-gradient-to-r from-[#141210] via-[#141210]/85 to-[#141210]/20 pointer-events-none"></div>
              <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                {/* Left Column: Headline, Subtitle, CTA */}
                <div className="space-y-4">
                  <p className="text-[#e5bc69] italic font-serif text-sm sm:text-base">High-end, artisanal feel</p>
                  <div className="inline-flex items-center space-x-1.5 bg-[#141210] px-3 py-1 rounded-full text-[10px] font-extrabold tracking-wider uppercase text-[#e5bc69] border border-[#dfb25e]/30">
                    <span className="w-2 h-2 rounded-full bg-[#e5bc69] animate-pulse inline-block"></span>
                    <span>{heroBanner.badgeText || "EXPRESS PICKUP IN 30 MINS • Zero waiting"}</span>
                  </div>
                  <h2 className="hero-heading text-2xl sm:text-3xl lg:text-4xl font-serif font-black leading-tight tracking-tight text-[#f5f2eb]">
                    {heroBanner.title || "Premium Quality Masalas & Freshly Ground Flour"}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#a8a39a] font-medium leading-relaxed">
                    {heroBanner.subtitle || "Freshly milled flours & authentic whole spices • Counter pickup daily 7 AM – 9 PM."}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      onClick={() => setCurrentTab('catalog')}
                      className="hero-cta font-extrabold text-xs px-6 py-3 rounded-full text-[#141210] uppercase tracking-wider transition transform hover:scale-105 shadow-[0_4px_14px_rgba(229,188,105,0.2)] cursor-pointer inline-flex items-center space-x-2"
                      style={{ background: 'linear-gradient(90deg, #b88937 0%, #e5bc69 50%, #b78735 100%)' }}
                    >
                      <span>Explore Catalog</span>
                      <span className="material-symbols-outlined text-sm">arrow_forward</span>
                    </button>
                    <button
                      onClick={() => setCurrentTab('catalog')}
                      className="hero-cta font-extrabold text-xs px-6 py-3 rounded-full text-[#e5bc69] uppercase tracking-wider border border-[#e5bc69]/40 bg-[#141210] hover:bg-[#dfb25e]/10 transition cursor-pointer"
                    >
                      Learn Our Process
                    </button>
                  </div>
                </div>

                {/* Right Column: Floating Featured Product Card & Carousel Controls */}
                <div className="flex flex-col items-center md:items-end">
                  {adCards.length > 0 && (() => {
                    const currentItem = adCards[adIndex % adCards.length];
                    if (!currentItem) return null;
                    return (
                      <div className="w-full max-w-xs bg-[#141210] text-[#f5f2eb] rounded-2xl p-3.5 shadow-2xl border border-[#dfb25e]/30 flex flex-row items-center transition-all duration-300">
                        {/* Left: Thumbnail & Discount Badge */}
                        <div className="w-20 h-20 rounded-xl overflow-hidden bg-[#1c1d21] flex-shrink-0 relative border border-white/5">
                          <ProductImage src={currentItem?.img} alt={currentItem?.title} className="w-full h-full object-cover" />
                          {currentItem?.discount && (
                            <span className="absolute top-1 left-1 bg-[#e5bc69] text-[#141210] text-[8.5px] font-black px-1.5 py-0.5 rounded-full shadow-xs">
                              {currentItem?.discount}
                            </span>
                          )}
                        </div>

                        {/* Right Details */}
                        <div className="flex-1 min-w-0 flex flex-col justify-center ml-3 py-0.5">
                          <span className="text-[9px] font-extrabold text-[#e5bc69] uppercase tracking-wider block truncate">
                            {currentItem?.category}
                          </span>
                          <h4 className="font-extrabold text-xs text-[#f5f2eb] font-bold truncate mt-0.5" title={currentItem?.title}>
                            {currentItem?.title}
                          </h4>
                          <p className="text-[10px] text-[#a8a39a] font-medium mb-1">
                            {currentItem?.pack}
                          </p>

                          <div className="flex items-center justify-between mt-1">
                            <div className="flex items-center space-x-1">
                              <span className="text-xs font-black text-[#e5bc69] font-extrabold font-mono-num">
                                ₹{currentItem?.price}
                              </span>
                              {currentItem?.mrp > currentItem?.price && (
                                <span className="text-[9px] text-[#a8a39a] line-through font-mono-num">
                                  ₹{currentItem?.mrp}
                                </span>
                              )}
                            </div>

                            <div>
                              {(() => {
                                const activeCard = currentItem;
                                const matchingProduct = products.find(p => p && (p.id === activeCard.id || p.productId === activeCard.id || (p.name && p.name.trim().toLowerCase() === activeCard.title.trim().toLowerCase()))) || {
                                  id: activeCard.id,
                                  name: activeCard.title,
                                  category: activeCard.category,
                                  unit: activeCard.pack,
                                  mrp: activeCard.mrp,
                                  storePrice: activeCard.price,
                                  imageUrl: activeCard.img
                                };
                                const pid = matchingProduct.id || matchingProduct.productId || matchingProduct.name;
                                const qty = cart[pid] || 0;

                                return qty > 0 ? (
                                  <div className="flex items-center space-x-1 bg-[#dfb25e]/20 border border-[#dfb25e]/40 px-1.5 py-0.5 rounded-lg">
                                    <button onClick={() => removeFromCart(matchingProduct)} className="text-[#f5f2eb] font-bold px-1 text-xs">-</button>
                                    <span className="font-extrabold text-[#e5bc69] text-xs w-4 text-center font-mono-num">{qty}</span>
                                    <button onClick={() => addToCart(matchingProduct)} className="text-[#f5f2eb] font-bold px-1 text-xs">+</button>
                                  </div>
                                ) : (
                                  <button
                                    onClick={() => addToCart(matchingProduct)}
                                    disabled={!storeOpen}
                                    style={{ background: 'linear-gradient(90deg, #b88937 0%, #e5bc69 50%, #b78735 100%)' }}
                                    className="text-[#141210] font-bold hover:brightness-105 text-[11px] font-extrabold px-3 py-1 rounded-xl transition shadow-xs cursor-pointer"
                                  >
                                    + Add
                                  </button>
                                );
                              })()}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Carousel Pagination & Arrow Controls */}
                  <div className="w-full max-w-xs flex items-center justify-between mt-2 px-1">
                    <div className="flex items-center space-x-1.5">
                      {adCards.map((_, i) => (
                        <button
                          key={i}
                          onClick={() => setAdIndex(i)}
                          className={`h-1.5 rounded-full transition-all duration-300 ${i === adIndex ? 'w-5 bg-[#e5bc69]' : 'w-1.5 bg-[#a8a39a]/40'}`}
                        />
                      ))}
                    </div>
                    <div className="flex space-x-1.5">
                      <button
                        onClick={() => setAdIndex((adIndex - 1 + adCards.length) % adCards.length)}
                        className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 text-[#f5f2eb] flex items-center justify-center text-xs transition cursor-pointer"
                      >
                        ‹
                      </button>
                      <button
                        onClick={() => setAdIndex((adIndex + 1) % adCards.length)}
                        className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 text-[#f5f2eb] flex items-center justify-center text-xs transition cursor-pointer"
                      >
                        ›
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Dynamic Home Offer Banner Slot (Sits below Hero, collapses to 0 height when no active banner) */}
            {(() => {
              const activeBanner = offerBanners.find(b => b.isEnabled !== false && b.title);
              if (!activeBanner) return null;
              return (
                <div className="w-full bg-[#1c1d21] text-[#f5f2eb] p-4 sm:p-5 rounded-2xl border border-[#dfb25e]/40 shadow-lg flex flex-row items-center justify-between gap-4">
                  <div className="flex-1 min-w-0 space-y-1">
                    <span className="bg-[#e5bc69] text-[#141210] font-black text-[9px] uppercase px-2 py-0.5 rounded-md inline-block">
                      {activeBanner.badgeText || "SPECIAL OFFER"}
                    </span>
                    <h3 className="font-serif font-extrabold text-sm sm:text-base text-[#f5f2eb] truncate">
                      {activeBanner.title}
                    </h3>
                    <p className="text-xs text-[#a8a39a] line-clamp-2">
                      {activeBanner.subtitle}
                    </p>
                  </div>
                  {activeBanner.imageUrl && (
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden flex-shrink-0 border border-white/10">
                      <ProductImage src={activeBanner.imageUrl} alt={activeBanner.title} className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Shop by Category (Present ONCE with Gold Circular Rings) */}
            <div className="w-full">
              <div className="flex items-center justify-between mb-2 sm:mb-4">
                <h3 className="text-xs sm:text-lg font-serif font-extrabold text-[#f5f2eb] uppercase tracking-wider">
                  Shop by Category
                </h3>
                <button
                  onClick={() => { setSelectedCategory("All"); setCurrentTab('catalog'); }}
                  className="text-[#e5bc69] font-bold text-xs hover:underline flex items-center space-x-0.5 cursor-pointer"
                >
                  <span>View All</span>
                  <span className="material-symbols-outlined text-sm">arrow_forward</span>
                </button>
              </div>

              <div className="flex flex-nowrap overflow-x-auto gap-2 sm:gap-4 pb-2 scroll-smooth no-scrollbar w-full">
                {SHOP_CATEGORIES.map(cat => (
                  <div
                    key={cat.id}
                    onClick={() => { setSelectedCategory(cat.name); setCurrentTab('catalog'); }}
                    className="bg-[#171717] sm:bg-[#1c1d21] p-1.5 sm:p-3 rounded-xl sm:rounded-2xl border border-[#242424] text-center cursor-pointer hover:border-[#E5C158] transition flex flex-col items-center justify-between h-[100px] sm:h-[150px] shrink-0 w-[68px] sm:w-[120px] group"
                  >
                    <div className="w-9 h-9 sm:w-14 sm:h-14 rounded-full border border-[#E5C158] overflow-hidden bg-[#101010] flex-shrink-0 group-hover:scale-105 transition shadow-inner flex items-center justify-center p-0.5 relative">
                      {cat.image ? (
                        <>
                          <img
                            src={cat.image}
                            alt={cat.name}
                            loading="lazy"
                            className="w-full h-full object-contain rounded-full"
                            onError={(e) => {
                              e.target.style.display = 'none';
                              const fallback = e.target.nextElementSibling;
                              if (fallback) fallback.style.display = 'inline-flex';
                            }}
                          />
                          <span className="material-symbols-outlined text-[#E5C158] text-base sm:text-2xl absolute inset-0 items-center justify-center" style={{ display: 'none' }}>
                            {cat.id === 'cat_9' ? 'fastfood' : 'storefront'}
                          </span>
                        </>
                      ) : (
                        <span className="material-symbols-outlined text-[#E5C158] text-base sm:text-2xl">
                          {cat.id === 'cat_9' ? 'fastfood' : 'storefront'}
                        </span>
                      )}
                    </div>
                    <span className="text-[9px] sm:text-xs font-semibold text-center leading-tight text-[#f5f2eb] group-hover:text-[#E5C158] transition line-clamp-2 mt-1">
                      {cat.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Glowing Coupon Pill Banner & Store Offers */}
            <div className="w-full">
              <div className="flex items-center justify-between mb-2 sm:mb-4">
                <h3 className="text-xs sm:text-lg font-serif font-extrabold text-[#f5f2eb] uppercase tracking-wider">
                  Active Store Offers & Coupons
                </h3>
              </div>

              <div
                id="coupon-scroll-container"
                onMouseEnter={() => setIsCouponHovered(true)}
                onMouseLeave={() => setIsCouponHovered(false)}
                onTouchStart={() => setIsCouponHovered(true)}
                onTouchEnd={() => setIsCouponHovered(false)}
                className="flex flex-nowrap overflow-x-auto gap-2 sm:grid sm:grid-cols-2 sm:gap-4 pb-2 no-scrollbar w-full"
              >
                {coupons.filter(c => c.isActive !== false).map((coupon, idx) => {
                  return (
                    <div
                      key={coupon.id || idx}
                      onClick={() => {
                        navigator.clipboard?.writeText(coupon.code);
                        showToast(`Coupon ${coupon.code} copied!`);
                      }}
                      className="shrink-0 w-[155px] sm:w-auto min-h-0 p-2 sm:p-3.5 rounded-xl sm:rounded-2xl bg-[#1c1d21] border border-[#e5bc69] shadow-[0_0_10px_rgba(229,188,105,0.18)] cursor-pointer transition transform hover:scale-[1.02] flex items-center justify-between px-2.5 sm:px-5"
                    >
                      <div>
                        <div className="flex items-center space-x-1 sm:space-x-2">
                          <span className="text-[9px] sm:text-xs font-black px-1.5 py-0.5 rounded bg-[#e5bc69] text-[#141210] uppercase tracking-wider">
                            {coupon.code}
                          </span>
                          <span className="text-[7px] sm:text-[10px] text-[#e5bc69] font-bold">
                            COPY
                          </span>
                        </div>
                        <h4 className="text-xs sm:text-base font-black text-[#f5f2eb] mt-0.5 sm:mt-1">
                          {renderCouponDiscount(coupon)}
                        </h4>
                      </div>
                      <span className="material-symbols-outlined text-xs sm:text-base text-[#e5bc69]">content_copy</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Featured & Clearance Specials */}
            <div className="w-full">
              <div className="flex items-center justify-between mb-2 sm:mb-4">
                <h3 className="text-xs sm:text-lg font-serif font-extrabold text-[#f5f2eb] uppercase tracking-wider">
                  Featured & Clearance Specials
                </h3>
                <button
                  onClick={() => setCurrentTab('catalog')}
                  className="text-[#e5bc69] font-bold text-xs hover:underline flex items-center space-x-0.5 cursor-pointer"
                >
                  <span>Explore Catalog</span>
                  <span className="material-symbols-outlined text-sm">arrow_forward</span>
                </button>
              </div>

              <div className="product-grid w-full">
                {products.slice(0, 6).map(product => (
                  <ProductCardItem
                    key={product.id}
                    product={product}
                    cart={cart}
                    addToCart={addToCart}
                    removeFromCart={removeFromCart}
                    storeOpen={storeOpen}
                    wishlist={wishlist}
                    toggleWishlist={toggleWishlist}
                  />
                ))}
              </div>
            </div>

            {/* Admin-Created Custom Home Sections */}
            {homeSections.filter(s => s.isActive).map(sec => (
              <div key={sec.id} className="w-full">
                <div className="flex items-center justify-between mb-2 sm:mb-4">
                  <h3 className="text-xs sm:text-lg font-serif font-extrabold text-[#f5f2eb] uppercase tracking-wider">
                    {sec.title}
                  </h3>
                  {sec.type === 'CATEGORY' && (
                    <button
                      onClick={() => setCurrentTab('catalog')}
                      className="text-[#e5bc69] font-bold text-xs hover:underline flex items-center space-x-0.5 cursor-pointer"
                    >
                      <span>View All</span>
                      <span className="material-symbols-outlined text-sm">arrow_forward</span>
                    </button>
                  )}
                </div>

                {sec.type === 'CATEGORY' ? (
                  <div className="grid grid-cols-3 sm:grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-2 sm:gap-4 pb-1 w-full items-stretch">
                    {sec.contentIds.map(cat => (
                      <div
                        key={cat}
                        onClick={() => { setSelectedCategory(cat); setCurrentTab('catalog'); }}
                        className="bg-[#1c1d21] p-2.5 rounded-2xl shadow-xs border border-white/10 text-center cursor-pointer hover:border-[#dfb25e] transition flex flex-col items-center justify-between h-full min-h-[135px] group"
                      >
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-[#141210] overflow-hidden mb-1 flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition">
                           <span className="material-symbols-outlined text-2xl text-[#e5bc69]">shopping_cart</span>
                        </div>
                        <span className="text-[10px] font-bold text-[#f5f2eb] leading-tight min-h-[2rem] flex items-center justify-center text-center line-clamp-2">
                          {cat}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="product-grid pb-1 w-full">
                    {sec.contentIds.map(pid => {
                      const item = products.find(p => p.id === pid);
                      if (!item) return null;
                      return (
                        <ProductCard
                          key={item.id}
                          product={item}
                          cart={cart}
                          addToCart={addToCart}
                          removeFromCart={removeFromCart}
                          storeOpen={storeOpen}
                          wishlist={wishlist}
                          toggleWishlist={toggleWishlist}
                          allowAddToCart={allowAddToCart}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            ))}

            {/* Dark Charcoal & Gold Footer */}
            <footer className="bg-[#18191c] text-[#f5f2eb] p-6 md:p-10 text-center border-t border-white/10 mt-12 space-y-4 w-full">
              <div className="max-w-[1280px] mx-auto space-y-4">
                <div className="flex flex-col items-center justify-center space-y-1">
                  <h4 className="font-serif font-extrabold text-sm sm:text-base text-[#e5bc69]">{STORE_NAME}</h4>
                  <p className="text-[10px] sm:text-xs text-[#a8a39a]">
                    Main Market, Sector 18 • Counter pickup daily 7 AM – 9 PM
                  </p>
                </div>
                <div className="w-full h-px bg-white/10 my-3"></div>
                <div className="flex flex-wrap justify-center gap-6 items-center">
                  <button onClick={() => setTermsModalOpen(true)} className="flex items-center space-x-1.5 text-[#e5bc69] hover:underline transition-colors cursor-pointer">
                    <span className="material-symbols-outlined text-[14px]">description</span>
                    <span className="text-[10px] sm:text-xs font-bold text-[#f5f2eb]">Terms & Conditions</span>
                  </button>
                  <button onClick={() => setPrivacyModalOpen(true)} className="flex items-center space-x-1.5 text-[#e5bc69] hover:underline transition-colors cursor-pointer">
                    <span className="material-symbols-outlined text-[14px]">security</span>
                    <span className="text-[10px] sm:text-xs font-bold text-[#f5f2eb]">Privacy Policy</span>
                  </button>
                </div>
                <p className="text-[10px] text-[#a8a39a] pt-2">© {new Date().getFullYear()} Shiv Shakti Flour Mill & Masala Centre. All rights reserved.</p>
              </div>
            </footer>
          </div>
          )
        )}

        {/* CATALOG TAB - Pinned Search/Filters & Isolated Right Grid Scrolling Only */}
        {currentTab === 'catalog' && (
          <div className="flex flex-col h-full min-h-0 overflow-hidden bg-[#141210] text-[#f5f2eb]">
            {/* Pinned Search Input & Filter/Sort Strip (Fixed Dark Container) */}
            <div className="bg-[#18191c] border border-[#dfb25e]/25 rounded-xl p-3 mb-2 space-y-2 flex-shrink-0">
              {/* Search Input Form with Metallic Gold Search Button */}
              <form onSubmit={handleSearchSubmit} className="relative flex items-center w-full bg-[#141210] rounded-xl border border-white/10 focus-within:border-[#e5bc69] shadow-2xs overflow-hidden px-1">
                <span className="material-symbols-outlined inline-flex items-center justify-center text-[#8f8a80] text-base pl-2 leading-none">search</span>
                <input
                  type="text"
                  placeholder="Search atta, dal, spices, pack size..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-transparent px-2 py-1 focus:outline-none text-[11px] text-[#f5f2eb] placeholder-[#8f8a80]"
                />
                <div className="flex items-center space-x-1 pr-1">
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="text-[#8f8a80] hover:text-[#f5f2eb] text-[10px] px-1 font-bold inline-flex items-center justify-center"
                      title="Clear Search"
                    >
                      ✕
                    </button>
                  )}
                  <button
                    type="submit"
                    style={{ background: 'linear-gradient(90deg, #b88937 0%, #e5bc69 50%, #b78735 100%)' }}
                    className="p-1 rounded-lg text-[#141210] font-bold transition shadow-2xs inline-flex items-center justify-center cursor-pointer hover:brightness-105"
                    title="Search"
                  >
                    <span className="material-symbols-outlined text-xs inline-flex items-center justify-center leading-none">search</span>
                  </button>
                </div>
              </form>

              {/* Filter & Sort Bar (Horizontal Gold & Dark Chips) */}
              <div className="flex items-center space-x-1.5 overflow-x-auto pb-0.5 no-scrollbar text-[10px]">
                <button
                  onClick={() => setOnlyClearance(!onlyClearance)}
                  className={`flex-shrink-0 px-2.5 py-1 rounded-full font-bold transition flex items-center space-x-0.5 ${
                    onlyClearance ? 'bg-rose-950/80 border border-rose-500 text-rose-300 shadow-2xs' : 'bg-[#1c1d21] border border-white/10 text-[#d6d2c9] hover:border-[#dfb25e]/50 hover:text-[#e5bc69]'
                  }`}
                >
                  <span>🔥 Clearance</span>
                </button>
                <button
                  onClick={() => setCatalogSortOption(catalogSortOption === 'price_asc' ? 'default' : 'price_asc')}
                  className={`flex-shrink-0 px-2.5 py-1 rounded-full font-bold transition ${
                    catalogSortOption === 'price_asc' ? 'bg-[#e5bc69]/15 border border-[#e5bc69] text-[#e5bc69] font-semibold' : 'bg-[#1c1d21] border border-white/10 text-[#d6d2c9] hover:border-[#dfb25e]/50 hover:text-[#e5bc69]'
                  }`}
                >
                  <span>Price ↑</span>
                </button>
                <button
                  onClick={() => setCatalogSortOption(catalogSortOption === 'price_desc' ? 'default' : 'price_desc')}
                  className={`flex-shrink-0 px-2.5 py-1 rounded-full font-bold transition ${
                    catalogSortOption === 'price_desc' ? 'bg-[#e5bc69]/15 border border-[#e5bc69] text-[#e5bc69] font-semibold' : 'bg-[#1c1d21] border border-white/10 text-[#d6d2c9] hover:border-[#dfb25e]/50 hover:text-[#e5bc69]'
                  }`}
                >
                  <span>Price ↓</span>
                </button>
                <button
                  onClick={() => setCatalogSortOption(catalogSortOption === 'discount' ? 'default' : 'discount')}
                  className={`flex-shrink-0 px-2.5 py-1 rounded-full font-bold transition ${
                    catalogSortOption === 'discount' ? 'bg-[#e5bc69]/15 border border-[#e5bc69] text-[#e5bc69] font-semibold' : 'bg-[#1c1d21] border border-white/10 text-[#d6d2c9] hover:border-[#dfb25e]/50 hover:text-[#e5bc69]'
                  }`}
                >
                  <span>Max Discount</span>
                </button>
              </div>
            </div>

            {/* Split Pane Container - Locked Dark CATEGORIES Sidebar + Scrollable Right Grid */}
            <div className="flex gap-2.5 items-start flex-1 min-h-0 overflow-hidden pb-1">
              {/* Left Vertical Rail (Dark Elevated Panel) */}
              <div className="w-22 sm:w-26 shrink-0 flex-shrink-0 bg-[#18191c] rounded-xl border border-[#dfb25e]/25 p-1 shadow-2xs h-full overflow-y-auto no-scrollbar">
                <div className="px-1 py-1.5 text-[8px] font-bold text-[#e5bc69] uppercase tracking-widest text-center">
                  CATEGORIES
                </div>
                <div className="space-y-1.5 py-1">
                  {CATEGORIES.map((cat, idx) => {
                    const isSelected = selectedCategory === cat;
                    return (
                      <button
                        key={idx}
                        onClick={() => setSelectedCategory(cat)}
                        className={`w-full text-center px-1.5 py-2.5 rounded-lg text-[8.5px] transition relative leading-tight block cursor-pointer ${
                          isSelected ? 'border-l-4 border-[#e5bc69] bg-[#e5bc69]/15 text-[#e5bc69] font-bold shadow-2xs' : 'text-[#d6d2c9] hover:bg-[#1c1d21] hover:text-[#e5bc69]'
                        }`}
                      >
                        <span className="break-words leading-tight block">{cat}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Main Pane (Independent Product Card Scroll Container) */}
              <div className="flex-1 min-w-0 h-full overflow-y-auto no-scrollbar pb-20">
                {filteredCatalogProducts.length === 0 ? (
                  <div className="bg-[#18191c] p-6 rounded-2xl text-center space-y-3 border border-white/10 shadow-2xs">
                    <span className="material-symbols-outlined text-3xl text-[#dfb25e]/70">inventory_2</span>
                    <h3 className="font-bold text-xs text-[#f5f2eb]">No items found</h3>
                    <p className="text-[9.5px] text-[#a8a39a]">
                      {searchQuery ? `No products match "${searchQuery}" in category "${selectedCategory}".` : `No products found in category "${selectedCategory}".`}
                    </p>
                    <button
                      onClick={() => { setSelectedCategory("All"); setSearchQuery(""); setOnlyClearance(false); setCatalogSortOption("default"); }}
                      style={{ background: 'linear-gradient(90deg, #b88937 0%, #e5bc69 50%, #b78735 100%)' }}
                      className="text-[#141210] font-bold px-4 py-2 rounded-xl text-xs transition cursor-pointer hover:brightness-105 shadow"
                    >
                      Reset Filters & Clear Search
                    </button>
                  </div>
                ) : (
                  <div className="product-grid">
                    {filteredCatalogProducts.map(product => (
                      <ProductCardItem
                        key={product.id}
                        product={product}
                        cart={cart}
                        addToCart={addToCart}
                        removeFromCart={removeFromCart}
                        storeOpen={storeOpen}
                        wishlist={wishlist}
                        toggleWishlist={toggleWishlist}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* BAG / CART TAB (Premium Artisanal Dark Charcoal & Metallic Gold) */}
        {currentTab === 'cart' && (
          <div className="space-y-4 max-w-2xl mx-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="text-xl font-bold text-[#f5f2eb]">
                Your Pickup Bag <span className="text-[#e5bc69]">({cartItemCount} {cartItemCount === 1 ? 'Item' : 'Items'})</span>
              </h2>
              {cartItemCount > 0 && (
                <button onClick={clearCart} className="text-xs text-rose-400 font-bold hover:underline cursor-pointer">
                  Clear All
                </button>
              )}
            </div>

            {cartItemsList.length === 0 ? (
              <div className="bg-[#18191c] p-10 rounded-2xl text-center space-y-4 border border-[#dfb25e]/30 shadow-xl">
                <div className="bg-[#e5bc69]/10 border border-[#dfb25e]/35 text-[#e5bc69] w-16 h-16 rounded-full flex items-center justify-center mx-auto">
                  <span className="material-symbols-outlined text-3xl">shopping_bag</span>
                </div>
                <h3 className="font-bold text-lg text-[#f5f2eb]">Your Pickup Bag is Empty</h3>
                <p className="text-sm text-[#a8a39a] max-w-sm mx-auto">
                  Add daily flour, spices, or groceries to prepare for express store counter pickup.
                </p>
                <button
                  onClick={() => setCurrentTab('catalog')}
                  style={{ background: 'linear-gradient(90deg, #b88937 0%, #e5bc69 50%, #b78735 100%)' }}
                  className="text-[#141210] font-bold rounded-full px-6 py-2.5 text-xs uppercase tracking-wider transition shadow-lg hover:brightness-105 cursor-pointer inline-flex items-center space-x-2"
                >
                  <span>Browse Store Catalog</span>
                  <span className="material-symbols-outlined text-sm">arrow_forward</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Cart Items List */}
                <div className="bg-[#1c1d21] rounded-xl shadow-lg border border-white/10 divide-y divide-white/5 overflow-hidden">
                  {cartItemsList.map(({ product, qty, total }) => (
                    <div key={product.id} className="p-3 sm:p-4 flex items-center justify-between space-x-3">
                      <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-[#141210] border border-white/5 overflow-hidden flex-shrink-0">
                        <ProductImage src={resolveProductImageUrl(product)} alt={product.name} itemId={product.id} className="w-full h-full object-cover" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-xs sm:text-sm text-[#f5f2eb] truncate leading-tight">{product.name}</h4>
                        <p className="text-[10px] sm:text-xs text-[#a8a39a]">{product.unit} • ₹{product.storePrice} each</p>
                        <div className="text-xs sm:text-sm font-extrabold text-[#e5bc69] font-mono-num leading-tight mt-0.5">₹{total}</div>
                      </div>
                      <div className="flex items-center space-x-2 bg-[#141210] border border-[#dfb25e]/30 px-2 py-1 rounded-lg shrink-0">
                        <button onClick={() => removeFromCart(product)} className="text-[#f5f2eb] hover:text-[#e5bc69] font-extrabold px-1 text-xs cursor-pointer">-</button>
                        <span className="font-extrabold text-[#e5bc69] text-xs w-4 text-center font-mono-num">{qty}</span>
                        <button onClick={() => addToCart(product)} className="text-[#f5f2eb] hover:text-[#e5bc69] font-extrabold px-1 text-xs cursor-pointer">+</button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Pickup Slot Selection */}
                <div className="bg-[#18191c] p-4 rounded-xl shadow-lg border border-white/10 space-y-2.5">
                  <h3 className="font-bold text-xs sm:text-sm text-[#f5f2eb] flex items-center space-x-1.5">
                    <span className="material-symbols-outlined text-[#e5bc69] text-base">schedule</span>
                    <span>Select Express Pickup Time</span>
                  </h3>

                  <div className="grid grid-cols-4 gap-2 w-full">
                    {[
                      { id: "In 30 Mins", label: "30 Mins", sub: "Express" },
                      { id: "In 1 Hour", label: "1 Hour", sub: "Standard" },
                      { id: "Today 4:00 PM - 6:00 PM", label: "4-6 PM", sub: "Evening" },
                      { id: "Today 6:00 PM - 8:00 PM", label: "6-8 PM", sub: "Night" }
                    ].map((slot) => {
                      const isSelected = selectedSlot === slot.id || selectedSlot.includes(slot.label);
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => setSelectedSlot(slot.id)}
                          className={`aspect-square p-1.5 rounded-xl border flex flex-col items-center justify-center text-center transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-[#e5bc69]/15 border-2 border-[#e5bc69] text-[#e5bc69] shadow-2xs font-black'
                              : 'bg-[#1c1d21] border-white/10 text-[#a8a39a] hover:border-[#dfb25e]/40 hover:text-[#f5f2eb] font-bold'
                          }`}
                        >
                          <span className="text-[11px] mb-0.5 leading-none">⚡</span>
                          <span className="text-[9px] sm:text-[10px] font-black leading-tight block tracking-tight">
                            {slot.label}
                          </span>
                          <span className="text-[7.5px] font-extrabold text-[#a8a39a] mt-0.5 uppercase tracking-wider block">
                            {slot.sub}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Apply Coupon Input */}
                <div className="bg-[#18191c] p-4 rounded-xl shadow-lg border border-white/10 space-y-2.5">
                  <h3 className="font-bold text-xs sm:text-sm text-[#f5f2eb]">Apply Store Coupon</h3>
                  <div className="flex space-x-2">
                    <input
                      type="text"
                      placeholder="ENTER COUPON CODE (E.G. ATTA50)"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      className="flex-1 bg-[#141210] px-3 py-1.5 rounded-lg border border-white/10 text-xs font-bold uppercase focus:outline-none focus:border-[#e5bc69] text-[#f5f2eb] placeholder-[#8f8a80]"
                    />
                    <button
                      onClick={handleApplyCoupon}
                      style={{ background: 'linear-gradient(90deg, #b88937 0%, #e5bc69 50%, #b78735 100%)' }}
                      className="text-[#141210] font-extrabold px-4 py-1.5 rounded-lg text-xs shadow hover:brightness-105 transition cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                  {couponError && <p className="text-xs text-rose-400 font-bold">{couponError}</p>}
                  {couponSuccess && <p className="text-xs text-[#e5bc69] font-bold">{couponSuccess}</p>}
                  {appliedCouponCode && (
                    <div className="flex items-center justify-between bg-[#e5bc69]/15 p-2 rounded-lg border border-[#e5bc69]/40 text-xs text-[#e5bc69] font-bold">
                      <span>Applied: {appliedCouponCode}</span>
                      <button onClick={() => setAppliedCouponCode("")} className="text-rose-400 hover:underline cursor-pointer">Remove</button>
                    </div>
                  )}

                  {/* Slim Horizontal Coupon Bars */}
                  {coupons.filter(c => c.isActive !== false).length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-white/5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-extrabold text-[#a8a39a] uppercase tracking-wider">Available Store Offers</span>
                        {coupons.filter(c => c.isActive !== false).length > 2 && (
                          <button
                            type="button"
                            onClick={() => setShowAllCoupons(!showAllCoupons)}
                            className="text-[#e5bc69] font-extrabold text-[10px] hover:underline cursor-pointer"
                          >
                            {showAllCoupons ? "Show Less ▲" : `View All Coupons (${coupons.filter(c => c.isActive !== false).length}) ▼`}
                          </button>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        {(showAllCoupons
                          ? coupons.filter(c => c.isActive !== false)
                          : coupons.filter(c => c.isActive !== false).slice(0, 2)
                        ).map((coupon, idx) => (
                          <div
                            key={coupon.id || idx}
                            className="flex items-center justify-between bg-[#1c1d21] border border-white/10 px-3 py-2 rounded-lg text-xs transition hover:border-[#dfb25e]/40"
                          >
                            <div className="flex items-center space-x-2 min-w-0">
                              <span className="bg-[#e5bc69] text-[#141210] text-[9px] font-black px-2 py-0.5 rounded tracking-wide shrink-0 uppercase">
                                {coupon.code}
                              </span>
                              <span className="font-bold text-[#d6d2c9] truncate">
                                {renderCouponDiscountFlat(coupon)}
                                {coupon.applicableCategory ? ` on ${coupon.applicableCategory}` : ''}
                              </span>
                              {coupon.minSubtotal > 0 && (
                                <span className="text-[9px] font-semibold text-[#a8a39a] shrink-0">
                                  Min ₹{coupon.minSubtotal}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setCouponInput(coupon.code);
                                setAppliedCouponCode(coupon.code);
                                setCouponSuccess(`Coupon ${coupon.code} applied!`);
                                setCouponError("");
                              }}
                              className="text-[#e5bc69] font-extrabold text-xs hover:underline shrink-0 ml-2 cursor-pointer"
                            >
                              Apply
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Bill Summary */}
                <div className="bg-[#18191c] p-4 rounded-xl shadow-lg border border-white/10 space-y-2">
                  <h3 className="font-bold text-xs sm:text-sm text-[#f5f2eb]">Bill Details</h3>
                  <div className="space-y-1.5 text-xs text-[#a8a39a]">
                    <div className="flex justify-between">
                      <span>Items Subtotal</span>
                      <span className="font-mono-num font-bold text-[#f5f2eb]">₹{cartSubtotal}</span>
                    </div>
                    {discountAmount > 0 && (
                      <div className="flex justify-between text-[#e5bc69] font-bold">
                        <span>Coupon Discount</span>
                        <span className="font-mono-num">-₹{discountAmount}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Express Store Pickup Fee</span>
                      <span className="text-[#e5bc69] font-bold">FREE</span>
                    </div>
                    <div className="pt-2 border-t border-white/10 flex justify-between font-extrabold text-sm text-[#f5f2eb]">
                      <span>To Pay at Store Counter</span>
                      <span className="text-[#e5bc69] font-mono-num text-base font-black">₹{finalTotal}</span>
                    </div>
                  </div>
                </div>

                {/* Place Order CTA */}
                <button
                  onClick={handleCheckout}
                  disabled={!storeOpen}
                  style={{ background: 'linear-gradient(90deg, #b88937 0%, #e5bc69 50%, #b78735 100%)' }}
                  className="w-full text-[#141210] font-black py-3 rounded-xl shadow-xl transition text-sm flex items-center justify-center space-x-2 hover:brightness-105 cursor-pointer disabled:bg-slate-700 disabled:text-slate-500"
                >
                  <span className="material-symbols-outlined text-base">check_circle</span>
                  <span>Confirm Pickup Order (₹{finalTotal})</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* ORDERS TAB (Premium Artisanal Dark Charcoal & Metallic Gold) */}
        {currentTab === 'orders' && (
          <div className="space-y-4 max-w-2xl mx-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="text-xl font-bold text-[#f5f2eb]">
                Your Store Pickup Orders <span className="text-[#e5bc69]">({userOrders.length})</span>
              </h2>
              <span className="text-xs font-medium text-[#a8a39a]">Tap Order ID to View Pass</span>
            </div>

            {!user ? (
              <div className="bg-[#18191c] p-8 rounded-2xl text-center space-y-3 border border-[#dfb25e]/30 shadow-xl">
                <span className="material-symbols-outlined text-4xl text-[#e5bc69]">lock</span>
                <h3 className="font-bold text-sm text-[#f5f2eb]">Login to View Orders</h3>
                <p className="text-xs text-[#a8a39a] font-medium">Sign in to see active pickup passes, order progress, and history.</p>
                <button
                  onClick={() => openAuthModal()}
                  style={{ background: 'linear-gradient(90deg, #b88937 0%, #e5bc69 50%, #b78735 100%)' }}
                  className="text-[#141210] font-bold px-5 py-2 rounded-xl text-xs shadow hover:brightness-105 transition cursor-pointer"
                >
                  Login / Sign Up
                </button>
              </div>
            ) : userOrders.length === 0 ? (
              <div className="bg-[#18191c] p-8 rounded-2xl text-center space-y-3 border border-[#dfb25e]/30 shadow-xl">
                <span className="material-symbols-outlined text-4xl text-[#e5bc69]">receipt_long</span>
                <h3 className="font-bold text-sm text-[#f5f2eb]">No Orders Placed Yet</h3>
                <p className="text-xs text-[#a8a39a]">Your pickup orders will appear here with single-use QR passes.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {userOrders.map((order, index) => {
                  const idStr = order.orderId || order.id || `ORD-${index}`;
                  const isExpanded = expandedOrderId === idStr;
                  const itemsList = getOrderItemsList(order);
                  const totalItemsCount = getOrderTotalItemsCount(order, itemsList);
                  const formattedDate = formatOrderDateTime(order);
                  const isDelivered = order.status && (
                    order.status.toUpperCase() === 'DELIVERED' ||
                    order.status.toUpperCase() === 'COMPLETED'
                  );

                  return (
                    <div key={idStr} className="bg-[#18191c] rounded-2xl shadow-lg border border-[#dfb25e]/25 hover:border-[#dfb25e]/55 overflow-hidden transition-all duration-300">
                      {/* Compact Order ID Header Row - Click to Toggle */}
                      <div
                        onClick={() => setExpandedOrderId(isExpanded ? "" : idStr)}
                        className="p-3.5 flex items-center justify-between cursor-pointer hover:bg-white/5 transition"
                      >
                        <div className="flex items-center space-x-3 min-w-0">
                          <div className="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 bg-[#e5bc69]/10 border border-[#dfb25e]/35 text-[#e5bc69]">
                            <span className="material-symbols-outlined text-base">
                              {isDelivered ? 'task_alt' : 'receipt'}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center space-x-2">
                              <span className="text-sm font-mono-num font-bold text-[#f5f2eb] hover:text-[#e5bc69] truncate">
                                #{idStr}
                              </span>
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                isDelivered
                                  ? 'bg-[#e5bc69]/15 border border-[#dfb25e]/40 text-[#e5bc69]'
                                  : order.status === 'Ready for Pickup'
                                  ? 'bg-[#e5bc69] text-[#141210] font-black'
                                  : order.status === 'Cancelled'
                                  ? 'bg-rose-950/80 border border-rose-500 text-rose-300'
                                  : 'bg-[#1c1d21] border border-white/10 text-[#d6d2c9]'
                              }`}>
                                {order.status || 'Order Placed'}
                              </span>
                            </div>
                            <p className="text-xs text-[#a8a39a] font-medium truncate mt-0.5">
                              <span className="text-[#e5bc69] font-bold">₹{order.totalAmount || order.finalTotal || 0}</span> • {totalItemsCount} {totalItemsCount === 1 ? 'Item' : 'Items'} {formattedDate ? `• ${formattedDate}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center space-x-1.5 shrink-0">
                          <span className="text-xs font-semibold text-[#e5bc69] hover:text-[#f0c97a] hidden sm:inline">
                            {isExpanded ? 'Hide Details' : (isDelivered ? 'View Order' : 'View Pass')}
                          </span>
                          <span className="material-symbols-outlined text-[#a8a39a] text-lg transition-transform duration-300">
                            {isExpanded ? 'expand_less' : 'expand_more'}
                          </span>
                        </div>
                      </div>

                      {/* Expandable Order Detail Card View */}
                      {isExpanded && (
                        <div className="p-4 bg-[#141210] border-t border-white/10 space-y-3 animate-fadeIn">
                          {/* Single-Use QR Pass: Only rendered for active non-delivered orders */}
                          {!isDelivered ? (
                            <div className="bg-[#18191c] p-4 rounded-xl border border-[#dfb25e]/30 text-center space-y-2 shadow-md">
                              <p className="text-[10px] font-bold text-[#e5bc69] uppercase tracking-wider">
                                Single-Use Pickup Pass
                              </p>
                              <div className="flex justify-center py-1">
                                <div className="bg-white p-2 rounded-lg inline-block shadow-md">
                                  <QRCodeDisplay value={`${window.location.protocol}//${window.location.host}/?verifyId=${idStr}`} size={130} />
                                </div>
                              </div>
                              <p className="text-[10px] text-[#a8a39a]">
                                Show this QR code at store counter for instant verification
                              </p>
                            </div>
                          ) : (
                            <div className="bg-[#18191c] p-3 rounded-xl border border-white/10 text-center shadow-sm">
                              <p className="text-xs font-bold text-[#a8a39a]">
                                ✓ Order Delivered • Pickup Pass Deactivated 🔒
                              </p>
                            </div>
                          )}

                          {/* Items List & Per-Item Cost */}
                          <div className="bg-[#18191c] p-3.5 rounded-xl border border-white/10 space-y-2 shadow-sm">
                            <h4 className="text-[10px] font-bold uppercase tracking-wider text-[#e5bc69]">
                              Ordered Items ({itemsList.length})
                            </h4>
                            <div className="divide-y divide-white/5">
                              {itemsList.map((item, idx) => (
                                <div key={idx} className="py-2 flex items-center justify-between text-xs">
                                  <div className="min-w-0 pr-2">
                                    <p className="font-bold text-[#f5f2eb] truncate text-xs">{item.name}</p>
                                    <p className="text-[10px] text-[#a8a39a]">{item.unit} × {item.qty}</p>
                                  </div>
                                  {item.price > 0 && (
                                    <span className="font-mono-num font-bold text-[#e5bc69] text-xs shrink-0">
                                      ₹{item.price * item.qty}
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Bill & Offer / Coupon Summary */}
                          <div className="bg-[#18191c] p-3.5 rounded-xl border border-white/10 space-y-1.5 text-xs text-[#a8a39a] shadow-sm">
                            <div className="flex justify-between">
                              <span>Items Subtotal</span>
                              <span className="font-mono-num font-bold text-[#f5f2eb]">
                                ₹{order.mrpAmount || order.subtotal || order.totalAmount || 0}
                              </span>
                            </div>

                            {(order.discountAmount > 0 || order.appliedCoupon || order.couponCode) && (
                              <div className="flex justify-between text-[#e5bc69] font-bold">
                                <span>Offer / Coupon ({order.appliedCoupon || order.couponCode || 'Applied'})</span>
                                <span className="font-mono-num">-₹{order.discountAmount || 0}</span>
                              </div>
                            )}

                            <div className="flex justify-between">
                              <span>Express Store Counter Pickup</span>
                              <span className="text-[#e5bc69] font-bold">FREE</span>
                            </div>

                            <div className="pt-2 border-t border-white/10 flex justify-between font-extrabold text-xs text-[#f5f2eb]">
                              <span>Total Paid / Payable</span>
                              <span className="text-[#e5bc69] font-mono-num text-sm font-black">
                                ₹{order.totalAmount || order.finalTotal || 0}
                              </span>
                            </div>
                          </div>

                          {/* Pickup Slot & Location */}
                          <div className="bg-[#18191c] p-3.5 rounded-xl border border-white/10 text-xs text-[#a8a39a] space-y-1 shadow-sm">
                            <p><span className="font-bold text-[#f5f2eb]">Pickup Slot:</span> ⚡ {order.pickupSlot || 'In 30 Mins'}</p>
                            <p><span className="font-bold text-[#f5f2eb]">Location:</span> {order.storeLocation || shopLocation}</p>
                          </div>

                          {/* Pre-Pickup Modify & Cancel Management */}
                          {!isDelivered && order.status !== 'Cancelled' && (
                            <div className="bg-[#18191c] p-3.5 rounded-xl border border-white/10 space-y-2 shadow-sm">
                              {(() => {
                                const pickupTime = order.pickupTimeMillis || (order.timestamp + 2 * 3600 * 1000);
                                const cutoffTime = pickupTime - (20 * 60 * 1000);
                                const canModifyOrCancel = Date.now() < cutoffTime;
                                if (!canModifyOrCancel && !isAdmin) {
                                  return (
                                    <p className="text-[10px] font-bold text-amber-300 bg-amber-950/60 p-2 rounded-lg border border-amber-500/40">
                                      🔒 Modification & cancellation locked (within 20 mins of pickup or order processed).
                                    </p>
                                  );
                                }
                                return (
                                  <div className="flex items-center space-x-2">
                                    <button
                                      onClick={() => {
                                        const baseItems = getOrderItemsList(order).map(it => ({ ...it, qty: Number(it.qty || 1), price: Number(it.price || it.storePrice || 100) }));
                                        setModifyingOrder({ ...order, editableItems: baseItems });
                                      }}
                                      className="flex-1 bg-blue-900/60 hover:bg-blue-800 border border-blue-500/40 text-blue-200 text-xs font-bold py-2 rounded-xl transition shadow flex items-center justify-center space-x-1 cursor-pointer"
                                    >
                                      <span className="material-symbols-outlined text-sm">edit</span>
                                      <span>Modify Order</span>
                                    </button>
                                    <button
                                      onClick={() => setCancellingOrder(order)}
                                      className="flex-1 bg-rose-950/60 hover:bg-rose-900 border border-rose-500/40 text-rose-300 text-xs font-bold py-2 rounded-xl transition shadow flex items-center justify-center space-x-1 cursor-pointer"
                                    >
                                      <span className="material-symbols-outlined text-sm">cancel</span>
                                      <span>Cancel Order</span>
                                    </button>
                                  </div>
                                );
                              })()}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>



      {/* 2. FIXED ICON-ONLY BOTTOM NAVIGATION BAR (Mobile only < 768px) */}
      <nav
        className="fixed bottom-0 inset-x-0 z-40 bg-[#18191c] text-[#f5f2eb] border-t border-white/10 shadow-2xl h-11 sm:h-14 px-3 sm:px-4 flex items-center justify-between md:hidden"
        aria-label="Main Navigation"
      >
        {/* Home Button */}
        <button
          onClick={() => setCurrentTab('home')}
          aria-label="Home"
          title="Home"
          className={`relative flex items-center justify-center transition-all duration-200 w-8 h-8 rounded-xl ${
            currentTab === 'home'
              ? 'bg-[#dfb25e] text-[#141210] shadow-md scale-105'
              : 'text-[#a8a39a] hover:text-[#f5f2eb]'
          }`}
        >
          <span className="material-symbols-outlined text-lg sm:text-2xl">home</span>
        </button>

        {/* Catalog Button */}
        <button
          onClick={() => setCurrentTab('catalog')}
          aria-label="Catalog"
          title="Catalog"
          className={`relative flex items-center justify-center transition-all duration-200 w-8 h-8 rounded-xl ${
            currentTab === 'catalog'
              ? 'bg-[#dfb25e] text-[#141210] shadow-md scale-105'
              : 'text-[#a8a39a] hover:text-[#f5f2eb]'
          }`}
        >
          <span className="material-symbols-outlined text-lg sm:text-2xl">grid_view</span>
        </button>

        {/* Bag / Cart Button */}
        <button
          onClick={() => setCurrentTab('cart')}
          aria-label={`Bag (${cartItemCount} items)`}
          title="Bag"
          className={`relative flex items-center justify-center transition-all duration-200 w-8 h-8 rounded-xl ${
            currentTab === 'cart'
              ? 'bg-[#dfb25e] text-[#141210] shadow-md scale-105'
              : 'text-[#a8a39a] hover:text-[#f5f2eb]'
          }`}
        >
          <span className="material-symbols-outlined text-lg sm:text-2xl">shopping_bag</span>
          {cartItemCount > 0 && (
            <span className="absolute -top-1 -right-1 bg-[#e5bc69] text-[#141210] text-[8px] sm:text-[9px] font-extrabold font-mono-num w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full flex items-center justify-center border-2 border-[#18191c] shadow-sm">
              {cartItemCount}
            </span>
          )}
        </button>

        {/* Orders Button */}
        <button
          onClick={() => setCurrentTab('orders')}
          aria-label="Orders"
          title="Orders"
          className={`relative flex items-center justify-center transition-all duration-200 w-8 h-8 rounded-xl ${
            currentTab === 'orders'
              ? 'bg-[#dfb25e] text-[#141210] shadow-md scale-105'
              : 'text-[#a8a39a] hover:text-[#f5f2eb]'
          }`}
        >
          <span className="material-symbols-outlined text-lg sm:text-2xl">receipt_long</span>
        </button>
      </nav>

      {/* Auth Modal (Passwordless Full Name + Email / Mobile Number + Fixed Google Sign In) */}
      {authModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[#18191c] w-full max-w-sm rounded-3xl p-6 shadow-[0_0_30px_rgba(229,188,105,0.18)] space-y-4 border border-[#e5bc69]/50 relative max-h-[90vh] overflow-y-auto no-scrollbar text-[#f5f2eb]">
            <button
              onClick={() => setAuthModalOpen(false)}
              className="absolute right-4 top-4 text-[#a8a39a] hover:text-[#f5f2eb] text-lg font-bold cursor-pointer"
              aria-label="Close Modal"
            >
              ✕
            </button>
            <div className="text-center space-y-1.5">
              <div className="w-12 h-12 rounded-2xl bg-[#e5bc69]/10 border border-[#dfb25e]/35 text-[#e5bc69] flex items-center justify-center mx-auto text-xl shadow-inner">
                <span className="material-symbols-outlined text-2xl text-[#e5bc69]">storefront</span>
              </div>
              <h3 className="font-serif font-extrabold text-base text-[#f5f2eb]">{STORE_NAME} Account</h3>
              <p className="text-xs text-[#a8a39a]">{authPromptMessage}</p>
              {authPromptMessage && authPromptMessage.includes("confirm your pickup order") && (
                <div className="bg-[#dfb25e]/20 border border-[#dfb25e] text-[#e5bc69] p-2.5 rounded-xl text-xs font-black text-center shadow-md animate-pulse mt-2">
                  🔒 {authPromptMessage}
                </div>
              )}
            </div>

            {authError && (
              <p className="text-xs text-rose-300 bg-rose-950/80 p-2.5 rounded-xl font-bold border border-rose-500/40 text-center">
                {authError}
              </p>
            )}

            {/* Google Sign In CTA */}
            <button
              type="button"
              disabled={isGoogleLoading}
              onClick={handleGoogleSignIn}
              className="w-full bg-[#1c1d21] hover:bg-white/10 text-[#f5f2eb] font-bold py-3 px-4 rounded-2xl border border-[#dfb25e]/45 text-sm shadow-lg transition flex items-center justify-center space-x-3 cursor-pointer group hover:border-[#e5bc69] my-2"
            >
              {isGoogleLoading ? (
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 border-2 border-[#a8a39a] border-t-[#e5bc69] rounded-full animate-spin" />
                  <span>Connecting to Google...</span>
                </div>
              ) : (
                <>
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                  <span>Continue with Google</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Edit Customer Profile Modal (Premium Dark & Metallic Gold) */}
      {profileModalOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#18191c] border border-[#dfb25e]/40 shadow-[0_0_40px_rgba(0,0,0,0.75)] rounded-2xl p-6 text-[#f5f2eb] w-full max-w-sm relative space-y-4">
            <button
              onClick={() => setProfileModalOpen(false)}
              className="absolute right-4 top-4 text-[#a8a39a] hover:text-[#e5bc69] hover:bg-white/5 rounded-full p-1.5 transition cursor-pointer text-sm font-bold"
              aria-label="Close Modal"
            >
              ✕
            </button>
            <div className="text-center space-y-1">
              <h3 className="font-serif font-bold text-lg text-[#f5f2eb]">Edit Customer Profile</h3>
              <p className="text-xs text-[#a8a39a]">Update your store pickup contact details</p>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <label className="text-[#e5bc69] text-xs font-semibold tracking-wide mb-1.5 block">Email Address (Non-Editable)</label>
                <input
                  type="email"
                  disabled
                  value={user?.email || ""}
                  className="w-full rounded-xl bg-[#141210]/60 border border-white/10 px-4 py-2.5 text-sm text-[#a8a39a] outline-none cursor-not-allowed font-medium"
                />
              </div>
              <div>
                <label className="text-[#e5bc69] text-xs font-semibold tracking-wide mb-1.5 block">Full Name</label>
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full rounded-xl bg-[#141210] border border-white/15 px-4 py-2.5 text-sm text-[#f5f2eb] placeholder-[#7a766d] outline-none transition focus:border-[#e5bc69] focus:ring-1 focus:ring-[#e5bc69]/40 font-medium"
                />
              </div>
              <div>
                <label className="text-[#e5bc69] text-xs font-semibold tracking-wide mb-1.5 block">Mobile Phone</label>
                <input
                  type="tel"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  placeholder="+91 9876543210"
                  className="w-full rounded-xl bg-[#141210] border border-white/15 px-4 py-2.5 text-sm text-[#f5f2eb] placeholder-[#7a766d] outline-none transition focus:border-[#e5bc69] focus:ring-1 focus:ring-[#e5bc69]/40 font-medium"
                />
              </div>
              <div>
                <label className="text-[#e5bc69] text-xs font-semibold tracking-wide mb-1.5 block">Address / Landmark</label>
                <input
                  type="text"
                  value={profileAddress}
                  onChange={(e) => setProfileAddress(e.target.value)}
                  placeholder="Main Market, Sector 18"
                  className="w-full rounded-xl bg-[#141210] border border-white/15 px-4 py-2.5 text-sm text-[#f5f2eb] placeholder-[#7a766d] outline-none transition focus:border-[#e5bc69] focus:ring-1 focus:ring-[#e5bc69]/40 font-medium"
                />
              </div>

              <button
                onClick={handleSaveProfile}
                style={{ background: 'linear-gradient(90deg, #b88937 0%, #e5bc69 50%, #b78735 100%)' }}
                className="w-full rounded-full py-3 text-sm font-bold text-[#141210] hover:brightness-105 transition shadow-[0_0_18px_rgba(229,188,105,0.25)] mt-2 cursor-pointer"
              >
                Save Profile Details
              </button>
            </div>
          </div>
        </div>
      )}



      {/* Floating Bottom Order Status Strip */}
      {activeNotification && (() => {
        const isCancelled = activeNotification.isCancelled || String(activeNotification.status).toLowerCase() === 'cancelled';
        const notifKey = `${activeNotification.id || activeNotification.orderId}_${activeNotification.status}`;
        return (
          <div className="fixed bottom-4 left-1/2 transform -translate-x-1/2 w-11/12 max-w-lg z-50 transition-all duration-300">
            <div className={`p-3 rounded-2xl shadow-2xl border flex items-center justify-between gap-3 ${isCancelled ? 'bg-[#2B1416] border-[#EF4444] text-[#EF4444]' : 'bg-[#1c1d21] border-[#dfb25e]/40 text-[#f5f2eb]'}`}>
              <div className="flex items-center space-x-2 min-w-0 flex-1 cursor-pointer" onClick={() => setCurrentTab('orders')}>
                <span className="text-sm">📦</span>
                <span className="text-xs font-bold truncate">
                  Order #{activeNotification.orderId || activeNotification.id}: {isCancelled ? 'Cancelled 🔒' : activeNotification.status}
                </span>
              </div>
              <div className="flex items-center space-x-2 flex-shrink-0">
                <button onClick={() => setCurrentTab('orders')} className={`text-xs font-extrabold hover:underline ${isCancelled ? 'text-[#EF4444]' : 'text-[#e5bc69]'}`}>
                  View Orders ›
                </button>
                <button onClick={() => dismissNotification(notifKey)} className="text-xs font-bold text-slate-400 hover:text-white px-1">
                  ✕
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Floating 9:16 Promo Ad / Announcement Overlay (Realtime Admin Synced) */}
      {floatingAd && floatingAd.isActive && showFloatingAdModal && floatingAd.mediaUri && (
        <div id="floating-ad-container" className="fixed bottom-16 right-2 sm:bottom-5 sm:right-5 z-20 flex flex-col items-end pointer-events-auto">
          <div className="bg-[#18191c] border border-[#dfb25e]/50 shadow-[0_0_20px_rgba(0,0,0,0.8)] rounded-xl p-1 sm:p-1.5 max-w-[76px] sm:max-w-[110px] w-full relative">
            <button
              onClick={() => setShowFloatingAdModal(false)}
              className="absolute -top-1 -right-1 bg-[#dfb25e] text-[#141210] w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center font-bold text-[9px] sm:text-[10px] shadow-md z-20 hover:bg-[#e5bc69] cursor-pointer"
              title="Close Promo"
            >
              ✕
            </button>
            <div className="w-full aspect-[9/16] max-h-[90px] sm:max-h-[140px] rounded-lg overflow-hidden bg-[#141210] relative border border-white/10">
              {floatingAd.mediaType === 'VIDEO' ? (
                <video
                  src={resolveMediaSrc(floatingAd.mediaUri || floatingAd.mediaUrl)}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : (
                <ProductImage
                  src={resolveMediaSrc(floatingAd.mediaUri || floatingAd.mediaUrl)}
                  alt={floatingAd.caption || "Promo Ad"}
                  className="w-full h-full object-cover"
                />
              )}
              {floatingAd.caption && (
                <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent p-1 text-center">
                  <p className="text-[7.5px] sm:text-[9px] font-bold text-[#f5f2eb] leading-tight line-clamp-2">
                    {floatingAd.caption}
                  </p>
                </div>
              )}
            </div>
            <div className="mt-1 text-center">
              <span className="text-[7px] sm:text-[8px] font-black text-[#e5bc69] uppercase tracking-wider block">
                SPECIAL OFFER
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Saved Wishlist Modal */}
      {wishlistModalOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#18191c] border border-[#dfb25e]/40 shadow-[0_0_40px_rgba(0,0,0,0.75)] rounded-2xl text-[#f5f2eb] w-full max-w-sm p-5 space-y-3.5 relative max-h-[85vh] flex flex-col">
            <button
              onClick={() => setWishlistModalOpen(false)}
              className="absolute right-4 top-4 text-[#a8a39a] hover:text-[#e5bc69] hover:bg-white/5 rounded-full p-1.5 transition text-lg font-bold cursor-pointer"
              aria-label="Close Modal"
            >
              ✕
            </button>
            <div className="text-center space-y-1 shrink-0">
              <div className="w-10 h-10 rounded-full bg-[#e5bc69]/15 border border-[#dfb25e]/40 text-[#e5bc69] flex items-center justify-center mx-auto text-xl">
                <span className="material-symbols-outlined text-2xl">favorite</span>
              </div>
              <h3 className="text-[#f5f2eb] font-bold text-lg">
                Saved Wishlist (<span className="text-[#e5bc69]">{wishlist.size}</span>)
              </h3>
              <p className="text-[#a8a39a] text-xs">Your favorite items saved for fast store pickup</p>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar space-y-2 pr-1 pt-1">
              {wishlist.size === 0 ? (
                <div className="text-center py-8 space-y-2">
                  <span className="material-symbols-outlined text-4xl text-[#dfb25e]/60">favorite_border</span>
                  <p className="text-[#f5f2eb] font-semibold text-xs">Your Wishlist is Empty</p>
                  <p className="text-[#a8a39a] text-xs">Tap the heart icon on any product card to save it here.</p>
                </div>
              ) : (
                Array.from(wishlist).map(pid => {
                  const product = products.find(p => (p.id === pid || p.productId === pid || p.name === pid));
                  if (!product) return null;
                  return (
                    <div key={pid} className="bg-[#1c1d21] border border-white/10 hover:border-[#dfb25e]/45 rounded-xl p-3 flex items-center justify-between space-x-2 transition">
                      <div className="w-10 h-10 rounded-xl bg-[#141210] overflow-hidden shrink-0 border border-white/10">
                        <ProductImage src={resolveProductImageUrl(product)} alt={product.name} className="w-full h-full object-cover" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-xs text-[#f5f2eb] truncate">{product.name}</h4>
                        <p className="text-[10px] text-[#a8a39a]">
                          {product.unit} • <span className="text-[#e5bc69] font-bold">₹{product.storePrice}</span>
                        </p>
                      </div>
                      <div className="flex items-center space-x-1.5 shrink-0">
                        <button
                          onClick={() => addToCart(product)}
                          className="bg-gradient-to-r from-[#b88937] via-[#e5bc69] to-[#b78735] text-[#141210] font-bold px-2.5 py-1 rounded-xl text-[10px] shadow-2xs transition hover:opacity-95"
                        >
                          + Add
                        </button>
                        <button
                          onClick={() => toggleWishlist(pid)}
                          className="text-[#a8a39a] hover:text-red-400 p-1 font-bold text-xs transition"
                          title="Remove from Wishlist"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Admin Panel Modal: Registered Users & Home Sections */}
      {adminPanelModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl p-5 shadow-2xl space-y-4 border border-slate-200 relative max-h-[85vh] flex flex-col">
            <button
              onClick={() => setAdminPanelModalOpen(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer"
            >
              ✕
            </button>
            <div className="flex items-center space-x-2 border-b border-slate-100 pb-2">
              <button
                onClick={() => setAdminActiveTab('users')}
                className={`text-xs font-extrabold px-3 py-1.5 rounded-xl transition cursor-pointer ${adminActiveTab === 'users' ? 'bg-[#10B981] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
              >
                👥 Users ({registeredUsers.length})
              </button>
              <button
                onClick={() => setAdminActiveTab('sections')}
                className={`text-xs font-extrabold px-3 py-1.5 rounded-xl transition cursor-pointer ${adminActiveTab === 'sections' ? 'bg-[#10B981] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
              >
                📋 Home Sections ({homeSections.length})
              </button>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar space-y-2.5 pr-1">
              {adminActiveTab === 'users' ? (
                registeredUsers.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">No registered users found in Firestore yet.</p>
                ) : (
                  registeredUsers.map((u) => (
                    <div key={u.id || u.userId} className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-1 text-xs">
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-slate-900 truncate">{u.name || "Valued Customer"}</span>
                        <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-md ${u.authProvider?.toLowerCase() === 'google' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                          {u.authProvider?.toLowerCase() === 'google' ? 'Google' : 'Email & Mobile'}
                        </span>
                      </div>
                      {u.isProfileEdited && (
                        <p className="text-[9.5px] font-bold text-amber-600">Edited • Previous: {u.previousName || 'Customer'}</p>
                      )}
                      <p className="text-[10px] text-slate-600 truncate">Email: {u.email || "Not provided"}</p>
                      <p className="text-[10px] text-slate-600 truncate">Mobile: {u.phone || u.mobile || "Not provided"}</p>
                      <p className="text-[9.5px] font-semibold text-emerald-700">Role: {u.role || "customer"} • Status: Active</p>
                    </div>
                  ))
                )
              ) : (
                <div className="space-y-3">
                  <button
                    onClick={() => {
                      const newSec = {
                        id: `sec_${Date.now()}`,
                        title: "New Custom Section",
                        type: "ITEM",
                        contentIds: products.slice(0, 4).map(p => p.id),
                        position: homeSections.length,
                        isActive: true
                      };
                      const updated = [...homeSections, newSec];
                      setHomeSections(updated);
                      saveHomeSectionsToFirestore(updated);
                    }}
                    className="w-full bg-[#10B981] hover:bg-emerald-600 text-white font-extrabold py-2 rounded-xl text-xs shadow transition cursor-pointer"
                  >
                    + Add New Home Section
                  </button>

                  {homeSections.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-4">No custom sections created yet.</p>
                  ) : (
                    homeSections.map((sec, idx) => (
                      <div key={sec.id} className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2 text-xs">
                        <div className="flex justify-between items-center">
                          <input
                            type="text"
                            value={sec.title}
                            onChange={(e) => {
                              const updated = [...homeSections];
                              updated[idx].title = e.target.value;
                              setHomeSections(updated);
                            }}
                            onBlur={() => saveHomeSectionsToFirestore(homeSections)}
                            className="font-bold text-slate-900 bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs w-2/3"
                          />
                          <button
                            onClick={() => {
                              const updated = [...homeSections];
                              updated[idx].isActive = !updated[idx].isActive;
                              setHomeSections(updated);
                              saveHomeSectionsToFirestore(updated);
                            }}
                            className={`text-[10px] font-bold px-2 py-1 rounded-lg cursor-pointer ${sec.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}
                          >
                            {sec.isActive ? 'Active ✓' : 'Hidden ✕'}
                          </button>
                        </div>
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[10px] font-semibold text-slate-500">Type: {sec.type} • {sec.contentIds?.length || 0} items</span>
                          <button
                            onClick={() => {
                              const updated = homeSections.filter((_, i) => i !== idx).map((s, i) => ({ ...s, position: i }));
                              setHomeSections(updated);
                              saveHomeSectionsToFirestore(updated);
                            }}
                            className="text-rose-600 font-bold text-[10px] hover:underline cursor-pointer"
                          >
                            Delete Section 🗑
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Terms & Conditions Modal */}
      {termsModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl p-5 shadow-2xl space-y-4 border border-slate-200 relative max-h-[85vh] flex flex-col">
            <button
              onClick={() => setTermsModalOpen(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer"
            >
              ✕
            </button>
            <div className="space-y-1 shrink-0">
              <h3 className="font-extrabold text-sm text-slate-900">Terms & Conditions</h3>
              <p className="text-[10px] text-slate-500">Shiv Shakti Flour Mill & Masala Centre</p>
            </div>
            <div className="flex-1 overflow-y-auto no-scrollbar space-y-3 text-xs text-slate-700 pb-2">
              <div>
                <h4 className="font-bold text-slate-900 mb-0.5">1. Order Placement & Stock Availability</h4>
                <p>All orders placed via Shiv Shakti Pickup are subject to stock availability at our physical counter. While our catalog and inventory sync in real time with our store and web backend, sudden counter sales may occasionally affect stock. We will notify you promptly if any item requires substitution or adjustment.</p>
              </div>
              <div>
                <h4 className="font-bold text-slate-900 mb-0.5">2. Counter Pickup & QR Pass Verification</h4>
                <p>Orders are prepared for counter pickup at our physical location (Main Market, Sector 18). Upon placing an order, you receive a unique Order ID and single-use digital QR pass. Please present this QR pass or Order ID at our pickup counter to collect your verified bags.</p>
              </div>
              <div>
                <h4 className="font-bold text-slate-900 mb-0.5">3. Pricing, Coupons, Weight & Freshness</h4>
                <p>Prices reflect counter store rates. Milled flours (Chakki Atta, Besan, Sooji) and whole spices are freshly prepared. Actual weight tolerances for loose or bagged items comply with standard weights and measures. Store coupons and promotional discounts are valid for specified subtotals and scope targets.</p>
              </div>
              <div>
                <h4 className="font-bold text-slate-900 mb-0.5">4. Cancellation & Uncollected Orders</h4>
                <p>You may cancel orders before they are packed or ready for pickup directly from your Orders history. Uncollected pickup orders remaining past closing hours (9 PM) without prior communication may be restocked or returned to inventory.</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Privacy Policy Modal */}
      {privacyModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl p-5 shadow-2xl space-y-4 border border-slate-200 relative max-h-[85vh] flex flex-col">
            <button
              onClick={() => setPrivacyModalOpen(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer"
            >
              ✕
            </button>
            <div className="space-y-1 shrink-0">
              <h3 className="font-extrabold text-sm text-slate-900">Privacy Policy</h3>
              <p className="text-[10px] text-slate-500">Shiv Shakti Flour Mill & Masala Centre</p>
            </div>
            <div className="flex-1 overflow-y-auto no-scrollbar space-y-3 text-xs text-slate-700 pb-2">
              <div>
                <h4 className="font-bold text-slate-900 mb-0.5">1. Information We Collect</h4>
                <p>We collect user account information (Name, Email Address, and Mobile Phone Number) provided during Google Sign-In or manual login, alongside your wishlist preferences, bag/cart state, and counter pickup order records.</p>
              </div>
              <div>
                <h4 className="font-bold text-slate-900 mb-0.5">2. How We Use Your Information</h4>
                <p>Your details are strictly used for order fulfillment, counter pickup verification, profile synchronization across devices, and store operations. We do not sell or share your personal data with third-party advertisers.</p>
              </div>
              <div>
                <h4 className="font-bold text-slate-900 mb-0.5">3. Profile Updates & Data Control</h4>
                <p>You can update your Name, Mobile Number, or Address at any time through your Profile page, which syncs in real time with our secure database. You may also sign out or clear your session data whenever you wish.</p>
              </div>
              <div>
                <h4 className="font-bold text-slate-900 mb-0.5">4. Security & Real-Time Sync</h4>
                <p>We utilize secure Firestore databases with robust security rules and encrypted local preferences to ensure your pickup orders and account details remain private, secure, and synchronized.</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Official Counter Pickup Pass Verification Modal (Premium Dark & Gold) */}
      {scannedVerifyId && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[#18191c] max-w-sm w-full rounded-2xl p-5 shadow-[0_0_30px_rgba(229,188,105,0.18)] border border-[#e5bc69]/50 space-y-4 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center space-x-2">
                <span className="material-symbols-outlined text-[#e5bc69] text-xl">verified</span>
                <h3 className="font-bold text-sm text-[#f5f2eb]">Store Pickup Pass Verification</h3>
              </div>
              <button
                onClick={() => {
                  setScannedVerifyId(null);
                  window.history.replaceState({}, document.title, window.location.pathname);
                }}
                className="text-[#a8a39a] hover:text-[#f5f2eb] font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            {scannedOrder ? (
              <div className="space-y-3">
                <div className="bg-[#e5bc69]/15 border border-[#dfb25e]/40 p-3 rounded-xl text-center">
                  <span className="text-[10px] font-black uppercase text-[#e5bc69] tracking-wider block">
                    ✓ AUTHENTIC COUNTER PICKUP PASS
                  </span>
                  <h4 className="font-black text-base text-[#f5f2eb] font-mono-num mt-1">
                    #{scannedOrder.orderId || scannedOrder.id}
                  </h4>
                </div>

                <div className="bg-[#141210] p-3 rounded-xl border border-white/10 text-xs space-y-1.5 text-[#a8a39a]">
                  <p><span className="font-bold text-[#f5f2eb]">Customer:</span> {scannedOrder.userName || scannedOrder.customerName || "Customer"}</p>
                  <p><span className="font-bold text-[#f5f2eb]">Phone:</span> {scannedOrder.userPhone || scannedOrder.customerPhone || "Not Provided"}</p>
                  <p><span className="font-bold text-[#f5f2eb]">Status:</span> <span className="font-extrabold text-[#e5bc69]">{scannedOrder.status || "Order Placed"}</span></p>
                  <p><span className="font-bold text-[#f5f2eb]">Pickup Slot:</span> ⚡ {scannedOrder.pickupSlot || "In 30 Mins"}</p>
                  <p><span className="font-bold text-[#f5f2eb]">Total Amount:</span> <span className="font-extrabold text-[#e5bc69] font-mono-num">₹{scannedOrder.totalAmount || scannedOrder.finalTotal || 0}</span></p>
                </div>

                <div className="bg-[#141210] p-3 rounded-xl border border-white/10 max-h-32 overflow-y-auto no-scrollbar text-xs">
                  <p className="text-[9px] font-bold text-[#e5bc69] uppercase tracking-wider mb-1">Items Summary:</p>
                  <p className="text-xs font-semibold text-[#f5f2eb] leading-tight">
                    {scannedOrder.itemsSummary || (scannedOrder.items ? scannedOrder.items.map(i => `${i.name} (x${i.qty})`).join(", ") : "Store Pickup Items")}
                  </p>
                </div>

                <button
                  onClick={() => {
                    showToast(`Pickup Pass #${scannedOrder.orderId || scannedOrder.id} Verified!`);
                    setScannedVerifyId(null);
                    window.history.replaceState({}, document.title, window.location.pathname);
                  }}
                  style={{ background: 'linear-gradient(90deg, #b88937 0%, #e5bc69 50%, #b78735 100%)' }}
                  className="w-full text-[#141210] font-black py-2.5 rounded-xl text-xs shadow hover:brightness-105 transition cursor-pointer"
                >
                  Confirm Counter Handover ✓
                </button>
              </div>
            ) : (
              <div className="text-center py-4 space-y-3">
                <span className="material-symbols-outlined text-3xl text-[#e5bc69]">search_off</span>
                <h4 className="font-bold text-sm text-[#f5f2eb]">Order Verification ID #{scannedVerifyId}</h4>
                <p className="text-xs text-[#a8a39a]">Pass is active or undergoing counter verification. Show Order ID to counter manager.</p>
                <button
                  onClick={() => {
                    setScannedVerifyId(null);
                    window.history.replaceState({}, document.title, window.location.pathname);
                  }}
                  style={{ background: 'linear-gradient(90deg, #b88937 0%, #e5bc69 50%, #b78735 100%)' }}
                  className="text-[#141210] font-bold px-5 py-2 rounded-xl text-xs shadow cursor-pointer hover:brightness-105"
                >
                  Close Verification
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {modifyingOrder && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white max-w-sm w-full rounded-3xl p-5 shadow-2xl space-y-4 border border-slate-200 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-extrabold text-sm text-slate-900">Modify Order #{modifyingOrder.orderId || modifyingOrder.id}</h3>
              <button onClick={() => setModifyingOrder(null)} className="text-slate-400 hover:text-slate-600 font-bold text-sm">✕</button>
            </div>
            <div className="max-h-64 overflow-y-auto space-y-2.5 pr-1">
              <p className="text-[11px] text-slate-500 font-medium">Adjust quantities (supports decimals e.g. 0.25, 0.5, 1.5, 2.5):</p>
              {(() => {
                const list = modifyingOrder.editableItems || (getOrderItemsList(modifyingOrder).map(it => ({ ...it, qty: Number(it.qty || 1), price: Number(it.price || it.storePrice || 100) })));
                return list.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between bg-slate-50 p-2 rounded-xl border border-slate-200 text-xs">
                    <div className="min-w-0 pr-2">
                      <p className="font-bold text-slate-900 truncate text-[11px]">{item.name}</p>
                      <p className="text-[9.5px] text-slate-500">{item.unit} • ₹{item.price}</p>
                    </div>
                    <div className="flex items-center space-x-1.5 shrink-0">
                      <button
                        onClick={() => {
                          const updatedList = [...list];
                          const newQ = Math.max(0, Number((updatedList[idx].qty - 0.5).toFixed(2)));
                          if (newQ > 0) {
                            updatedList[idx].qty = newQ;
                          } else {
                            updatedList.splice(idx, 1);
                          }
                          setModifyingOrder({ ...modifyingOrder, editableItems: updatedList });
                        }}
                        className="w-7 h-7 bg-white border border-slate-200 rounded-lg font-bold text-slate-700 flex items-center justify-center shadow-2xs hover:bg-slate-100"
                      >
                        -
                      </button>
                      <span className="font-extrabold text-slate-900 w-8 text-center font-mono-num">
                        {item.qty}
                      </span>
                      <button
                        onClick={() => {
                          const updatedList = [...list];
                          updatedList[idx].qty = Number((updatedList[idx].qty + 0.5).toFixed(2));
                          setModifyingOrder({ ...modifyingOrder, editableItems: updatedList });
                        }}
                        className="w-7 h-7 bg-emerald-500 text-white rounded-lg font-bold flex items-center justify-center shadow-2xs hover:bg-emerald-600"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ));
              })()}
            </div>
            <button
              onClick={() => {
                const list = modifyingOrder.editableItems || (getOrderItemsList(modifyingOrder).map(it => ({ ...it, qty: Number(it.qty || 1), price: Number(it.price || it.storePrice || 100) })));
                handleSaveModifiedOrder(modifyingOrder, list);
              }}
              className="w-full bg-[#10B981] hover:bg-emerald-600 text-white font-extrabold py-2.5 rounded-xl text-xs transition shadow cursor-pointer"
            >
              Save Changes ✓
            </button>
          </div>
        </div>
      )}

      {cancellingOrder && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white max-w-sm w-full rounded-3xl p-5 shadow-2xl space-y-4 border border-slate-200 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-extrabold text-sm text-slate-900">Cancel Order #{cancellingOrder.orderId || cancellingOrder.id}</h3>
              <button onClick={() => setCancellingOrder(null)} className="text-slate-400 hover:text-slate-600 font-bold text-sm">✕</button>
            </div>
            <div className="space-y-2.5">
              <p className="text-[11px] text-slate-500 font-medium">Please select a cancellation reason:</p>
              {(isAdmin ? adminPreseededReasons : userPreseededReasons).map((reason, idx) => (
                <div
                  key={idx}
                  onClick={() => {
                    setSelectedReasonType(reason);
                    if (!reason.includes("Other")) setCancelReasonInput(reason);
                    else setCancelReasonInput("");
                  }}
                  className={`p-2.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
                    selectedReasonType === reason
                      ? 'bg-rose-50 border-rose-300 text-rose-800'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {reason}
                </div>
              ))}
              {(selectedReasonType.includes("Other") || !selectedReasonType) && (
                <input
                  type="text"
                  placeholder="Enter custom cancellation reason..."
                  value={cancelReasonInput}
                  onChange={(e) => setCancelReasonInput(e.target.value)}
                  className="w-full bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-rose-500 font-medium"
                />
              )}
            </div>
            <button
              onClick={() => {
                const finalReason = selectedReasonType.includes("Other") ? cancelReasonInput.trim() : (selectedReasonType || cancelReasonInput.trim());
                if (!finalReason) {
                  showToast("Please provide a cancellation reason.");
                  return;
                }
                handleConfirmCancelOrder(cancellingOrder, finalReason);
              }}
              className="w-full bg-rose-600 hover:bg-rose-700 text-white font-extrabold py-2.5 rounded-xl text-xs transition shadow cursor-pointer"
            >
              Confirm Cancellation ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}



export default App;
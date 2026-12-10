import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  db, auth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult,
  signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, collection, doc, setDoc, getDoc, deleteDoc, onSnapshot
} from './firebase';

const STORE_NAME = "Shiv Shakti Flour Mill and Masala Centre";
const STORE_LOCATION_DEFAULT = "Shiv Shakti Flour Mill and Masala Centre, Main Market, Sector 18";

const INITIAL_PRODUCTS = [];
const INITIAL_COUPONS = [];

const INITIAL_CMS_BRANDS = [
  // Top Selling Brands
  { id: "brand_1", section: "top_selling", name: "Aashirvaad", logoUrl: "https://upload.wikimedia.org/wikipedia/en/thumb/e/e0/Aashirvaad_logo.png/320px-Aashirvaad_logo.png", bgTint: "#fef2f2", order: 1, active: true },
  { id: "brand_2", section: "top_selling", name: "MDH Masala", logoUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/07/MDH_Logo.svg/320px-MDH_Logo.svg.png", bgTint: "#fff7ed", order: 2, active: true },
  { id: "brand_3", section: "top_selling", name: "Fortune", logoUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/Fortune_Foods_Logo.png/320px-Fortune_Foods_Logo.png", bgTint: "#f0fdf4", order: 3, active: true },
  { id: "brand_4", section: "top_selling", name: "Catch Spices", logoUrl: "https://upload.wikimedia.org/wikipedia/en/thumb/b/b3/Catch_Spices_logo.png/320px-Catch_Spices_logo.png", bgTint: "#f0f9ff", order: 4, active: true },

  // BRANDS You Love
  { id: "brand_5", section: "brands_you_love", name: "Tata Sampann", logoUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8e/Tata_logo.svg/320px-Tata_logo.svg.png", bgTint: "#fef2f2", order: 1, active: true },
  { id: "brand_6", section: "brands_you_love", name: "Everest", logoUrl: "https://upload.wikimedia.org/wikipedia/en/thumb/c/c5/Everest_Spices_Logo.png/320px-Everest_Spices_Logo.png", bgTint: "#fff7ed", order: 2, active: true },
  { id: "brand_7", section: "brands_you_love", name: "Saffola", logoUrl: "https://upload.wikimedia.org/wikipedia/en/thumb/2/23/Saffola_logo.png/320px-Saffola_logo.png", bgTint: "#f0fdf4", order: 3, active: true },
  { id: "brand_8", section: "brands_you_love", name: "Dabur Honey", logoUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/1/1b/Dabur_Logo.svg/320px-Dabur_Logo.svg.png", bgTint: "#fefce8", order: 4, active: true },

  // Popular Brands
  { id: "brand_9", section: "popular_brands", name: "Rajdhani", logoUrl: "https://img.icons8.com/color/96/wheat.png", bgTint: "#fef2f2", order: 1, active: true },
  { id: "brand_10", section: "popular_brands", name: "Ramdev Masala", logoUrl: "https://img.icons8.com/color/96/chili-pepper.png", bgTint: "#fff7ed", order: 2, active: true },
  { id: "brand_11", section: "popular_brands", name: "Patanjali", logoUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6f/Patanjali_Ayurved_Logo.png/320px-Patanjali_Ayurved_Logo.png", bgTint: "#f0fdf4", order: 3, active: true },
  { id: "brand_12", section: "popular_brands", name: "Mother Dairy", logoUrl: "https://upload.wikimedia.org/wikipedia/en/thumb/4/4e/Mother_Dairy_logo.png/320px-Mother_Dairy_logo.png", bgTint: "#f0f9ff", order: 4, active: true }
];

const INITIAL_CMS_CATEGORIES = [
  // Shop by Category
  { id: "cat_cms_1", sectionType: "shop_by_category", title: "Flour Mill & Chakki", imageUrl: "https://img.icons8.com/color/96/wheat.png", order: 1, active: true },
  { id: "cat_cms_2", sectionType: "shop_by_category", title: "Spices & Masalas", imageUrl: "https://img.icons8.com/color/96/chili-pepper.png", order: 2, active: true },
  { id: "cat_cms_3", sectionType: "shop_by_category", title: "Pulses, Dals & Rice", imageUrl: "https://img.icons8.com/color/96/rice-bowl.png", order: 3, active: true },
  { id: "cat_cms_4", sectionType: "shop_by_category", title: "Edible Oils & Ghee", imageUrl: "https://img.icons8.com/color/96/olive-oil.png", order: 4, active: true },
  { id: "cat_cms_5", sectionType: "shop_by_category", title: "Dry Fruits & Nuts", imageUrl: "https://img.icons8.com/color/96/almond.png", order: 5, active: true },
  { id: "cat_cms_6", sectionType: "shop_by_category", title: "Sugar, Jaggery & Salt", imageUrl: "https://img.icons8.com/color/96/sugar-cube.png", order: 6, active: true },

  // Shop by Store
  { id: "store_cms_1", sectionType: "shop_by_store", title: "Fresh Mill Store", imageUrl: "https://img.icons8.com/color/96/wheat.png", order: 1, active: true },
  { id: "store_cms_2", sectionType: "shop_by_store", title: "Whole Spice Counter", imageUrl: "https://img.icons8.com/color/96/chili-pepper.png", order: 2, active: true },
  { id: "store_cms_3", sectionType: "shop_by_store", title: "Organic Grain Mart", imageUrl: "https://img.icons8.com/color/96/rice-bowl.png", order: 3, active: true },

  // Subcategory Groups
  { id: "sub_cms_1", sectionType: "subcategory_group", groupTitle: "Essential Flour & Grains", title: "Chakki Fresh Atta", imageUrl: "https://img.icons8.com/color/96/wheat.png", order: 1, active: true },
  { id: "sub_cms_2", sectionType: "subcategory_group", groupTitle: "Essential Flour & Grains", title: "Multigrain Atta", imageUrl: "https://img.icons8.com/color/96/wheat.png", order: 2, active: true },
  { id: "sub_cms_3", sectionType: "subcategory_group", groupTitle: "Essential Flour & Grains", title: "Basmati Rice", imageUrl: "https://img.icons8.com/color/96/rice-bowl.png", order: 3, active: true }
];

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

function BrandLogo({ brand, logoUrl, name, className = "", imgClassName = "" }) {
  const [imgError, setImgError] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);

  const url = logoUrl || brand?.logoUrl;
  const brandName = name || brand?.name || "Brand";

  if (imgError || !url) {
    const initials = brandName.split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();
    return (
      <div className={`flex items-center justify-center bg-[#e5bc69] text-[#141210] font-black font-serif rounded-md px-2 py-0.5 shadow-2xs border-0 ${className}`}>
        <span className="text-[10px] sm:text-xs tracking-wider">{initials}</span>
      </div>
    );
  }

  return (
    <div className={`flex items-center justify-center w-full h-full ${className}`}>
      <img
        src={url}
        alt={brandName}
        className={`w-full h-full object-contain border-0 transition-opacity duration-300 ${imgLoaded ? 'opacity-100' : 'opacity-0'} ${imgClassName}`}
        onLoad={() => setImgLoaded(true)}
        onError={() => setImgError(true)}
      />
    </div>
  );
}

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
      <div className={`flex flex-col items-center justify-center bg-[#ECFDF5] text-[#047857] ${className}`}>
        <span className="material-symbols-outlined text-2xl text-[#047857] mb-0.5">grain</span>
        <span className="text-[8px] font-bold uppercase tracking-wider text-slate-700 text-center px-1">Shiv Shakti</span>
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

// Global Reusable Product Card Component (~40-50% Smaller Footprint)
function ProductCard({ product, cart, addToCart, removeFromCart, storeOpen, wishlist = new Set(), toggleWishlist, allowAddToCart = true, className = "", isDarkMode = false }) {
  const pid = product.id || product.productId || product.name;
  const qty = cart[pid] || 0;
  const isWishlisted = wishlist instanceof Set ? wishlist.has(pid) : Array.isArray(wishlist) ? wishlist.includes(pid) : false;
  const categoryText = product.categoryLabel || product.category || "Grocery";

  const isClearance = product.isClearance || product.percentOff > 0 || (product.mrp && product.storePrice && product.mrp > product.storePrice);
  const effPrice = isClearance && product.mrp && product.percentOff ? Math.round(product.mrp * (1 - product.percentOff / 100)) : (product.storePrice || product.price || 0);
  const displayPrice = product.storePrice || product.price || effPrice;
  const discountPct = product.percentOff > 0 ? product.percentOff : (product.mrp && displayPrice && product.mrp > displayPrice ? Math.round(((product.mrp - displayPrice) / product.mrp) * 100) : 0);

  return (
    <div className={`bg-white text-[#0F172A] border border-emerald-100 hover:border-[#047857]/40 rounded-lg sm:rounded-xl shadow-2xs overflow-hidden flex flex-col justify-between h-full transition duration-300 relative group product-card ${className}`}>
      {/* Image Wrapper */}
      <div className="relative aspect-video w-full max-h-[58px] sm:max-h-[92px] lg:max-h-[110px] mx-auto bg-[#F8FAFC] overflow-hidden flex-shrink-0 p-1 sm:p-1.5 flex items-center justify-center">
        {discountPct > 0 && (
          <div className="absolute top-1 left-1 bg-[#047857] text-white text-[7px] sm:text-[9px] font-black px-1.5 py-0.2 rounded-full z-10 shadow-xs">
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
            className={`absolute top-1 right-1 w-4 h-4 sm:w-6 sm:h-6 rounded-full bg-white/90 border border-slate-200 ${isWishlisted ? 'text-rose-500' : 'text-slate-400 hover:text-[#047857]'} shadow-2xs flex items-center justify-center z-10 transition cursor-pointer`}
            title={isWishlisted ? "Remove from Wishlist" : "Add to Wishlist"}
          >
            <span className="material-symbols-outlined text-[9px] sm:text-xs">
              {isWishlisted ? 'favorite' : 'favorite_border'}
            </span>
          </button>
        )}
        <ProductImage
          src={resolveProductImageUrl(product)}
          alt={product.name}
          className="w-full h-full object-contain rounded-md sm:rounded-lg opacity-95 group-hover:opacity-100 group-hover:scale-105 transition duration-500"
        />
        {/* + Add button & stepper */}
        <div className="absolute bottom-[2px] right-[2px] sm:bottom-[6px] sm:right-[6px] z-10">
          {qty > 0 ? (
            <div className="flex items-center justify-between bg-[#047857] border border-[#047857] text-white rounded-md overflow-hidden shadow-2xs h-4 px-1 space-x-0.5 sm:h-6 sm:px-2 sm:text-[11px] sm:space-x-1">
              <button
                onClick={(e) => { e.stopPropagation(); removeFromCart(product); }}
                className="w-3 sm:w-3.5 flex items-center justify-center text-[#FBBF24] hover:bg-[#065f46] transition font-black text-[9px] sm:text-[11px] cursor-pointer"
              >
                -
              </button>
              <span className="text-[8px] sm:text-[11px] font-black text-white px-0.5 font-mono-num">{qty}</span>
              <button
                onClick={(e) => { e.stopPropagation(); addToCart(product); }}
                className="w-3 sm:w-3.5 flex items-center justify-center text-[#FBBF24] hover:bg-[#065f46] transition font-black text-[9px] sm:text-[11px] cursor-pointer"
              >
                +
              </button>
            </div>
          ) : (
            <button
              disabled={!allowAddToCart || !storeOpen || product.stockStatus === 'OUT_OF_STOCK'}
              onClick={(e) => { e.stopPropagation(); addToCart(product); }}
              className="h-4 px-1.5 bg-[#047857] hover:bg-[#065f46] disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed text-[#FBBF24] text-[8px] sm:h-6 sm:px-2.5 sm:text-[11px] font-black rounded-full shadow-2xs transition cursor-pointer flex items-center justify-center"
            >
              {allowAddToCart ? '+ Add' : 'PAUSED'}
            </button>
          )}
        </div>
      </div>

      {/* Card Body */}
      <div className="p-1.5 sm:p-2.5 flex flex-col flex-grow justify-between space-y-0.5 h-full bg-white">
        <div>
          <span className="text-[7px] sm:text-[9px] font-black text-slate-500 tracking-widest uppercase truncate block mb-0.5">
            {categoryText}
          </span>
          <h4 className="font-serif font-bold text-[9px] sm:text-xs text-[#0F172A] group-hover:text-[#047857] transition-colors leading-tight line-clamp-2 min-h-[1.5rem] sm:min-h-[2rem] flex items-center" title={product.name}>
            {product.name}
          </h4>
        </div>

        {/* Weight/unit and price */}
        <div className="pt-0.5">
          <p className="text-[8px] sm:text-[11px] text-slate-600 font-medium truncate">
            {product.unit} • <span className="font-black text-[9px] sm:text-xs text-[#047857] font-mono-num">₹{displayPrice}</span> {product.mrp > displayPrice && <span className="text-[7px] sm:text-[10px] text-slate-400 line-through font-mono-num ml-0.5">₹{product.mrp}</span>}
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

const getCategoryFallbackImage = (name) => {
  const norm = (name || "").toLowerCase();
  if (norm.includes("flour") || norm.includes("chakki") || norm.includes("atta") || norm.includes("grain") || norm.includes("wheat")) {
    return "https://img.icons8.com/color/96/wheat.png";
  }
  if (norm.includes("spice") || norm.includes("masala") || norm.includes("chili")) {
    return "https://img.icons8.com/color/96/chili-pepper.png";
  }
  if (norm.includes("oil") || norm.includes("ghee") || norm.includes("olive")) {
    return "https://img.icons8.com/color/96/olive-oil.png";
  }
  if (norm.includes("pulse") || norm.includes("dal") || norm.includes("rice")) {
    return "https://img.icons8.com/color/96/rice-bowl.png";
  }
  if (norm.includes("breakfast") || norm.includes("cereal")) {
    return "https://img.icons8.com/color/96/cereal.png";
  }
  if (norm.includes("pooja") || norm.includes("diya")) {
    return "https://img.icons8.com/color/96/diya.png";
  }
  if (norm.includes("chutney") || norm.includes("pickle") || norm.includes("sauce")) {
    return "https://img.icons8.com/color/96/sauce.png";
  }
  if (norm.includes("honey")) {
    return "https://img.icons8.com/color/96/honey.png";
  }
  if (norm.includes("ready") || norm.includes("cook") || norm.includes("instant")) {
    return "https://img.icons8.com/color/96/soup-plate.png";
  }
  if (norm.includes("dry fruit") || norm.includes("nut") || norm.includes("almond")) {
    return "https://img.icons8.com/color/96/almond.png";
  }
  if (norm.includes("baking") || norm.includes("biscuit") || norm.includes("bakery")) {
    return "https://img.icons8.com/color/96/flour.png";
  }
  if (norm.includes("herb") || norm.includes("tea") || norm.includes("coffee") || norm.includes("beverage")) {
    return "https://img.icons8.com/color/96/tea-cup.png";
  }
  if (norm.includes("salt") || norm.includes("sugar") || norm.includes("jaggery")) {
    return "https://img.icons8.com/color/96/sugar-cube.png";
  }
  if (norm.includes("dairy") || norm.includes("milk") || norm.includes("cheese")) {
    return "https://img.icons8.com/color/96/milk-bottle.png";
  }
  if (norm.includes("snack") || norm.includes("namkeen") || norm.includes("popcorn")) {
    return "https://img.icons8.com/color/96/popcorn.png";
  }
  if (norm.includes("personal") || norm.includes("household") || norm.includes("care") || norm.includes("soap")) {
    return "https://img.icons8.com/color/96/soap.png";
  }
  return "https://img.icons8.com/color/96/wheat.png";
};

const getCategorySvgIcon = (name) => {
  const imageUrl = getCategoryFallbackImage(name);
  return (
    <img
      src={imageUrl}
      alt={name || "Category"}
      className="w-full h-full object-contain p-1 border-0"
      onError={(e) => {
        e.target.onerror = null;
        e.target.src = "https://img.icons8.com/color/96/wheat.png";
      }}
    />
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

const HERO_BACKGROUND_SLIDES = [];
const DEFAULT_BANNERS = [];

function App() {
  // Permanent Light Mode
  const isDarkMode = false;

  // Primary State Initialization
  const [profileName, setProfileName] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profileAddress, setProfileAddress] = useState("");
  const [isUserDataLoaded, setIsUserDataLoaded] = useState(false);
  const isUserDataLoadedRef = useRef(false);
  const [user, setUser] = useState(null);
  const [isAuthInitializing, setIsAuthInitializing] = useState(true);
  const [currentTab, setCurrentTab] = useState('home'); // home, catalog, cart, orders
  const [expressPickupItemIds, setExpressPickupItemIds] = useState([]);
  const [homeSections, setHomeSections] = useState([]);
  const [categoriesList, setCategoriesList] = useState([]);
  const [catEditingId, setCatEditingId] = useState(null);
  const [catNameInput, setCatNameInput] = useState("");
  const [catImageInput, setCatImageInput] = useState("");
  const [catOrderInput, setCatOrderInput] = useState("0");
  const [catActiveInput, setCatActiveInput] = useState(true);
  const [offerBanners, setOfferBanners] = useState([]);
  const [bannersList, setBannersList] = useState([]);
  const [carouselSlideIndex, setCarouselSlideIndex] = useState(0);
  const [bannerEditingId, setBannerEditingId] = useState(null);
  const [bannerTitleInput, setBannerTitleInput] = useState("");
  const [bannerSubtitleInput, setBannerSubtitleInput] = useState("");
  const [bannerBadgeInput, setBannerBadgeInput] = useState("");
  const [bannerImageInput, setBannerImageInput] = useState("");
  const [bannerSlotInput, setBannerSlotInput] = useState("top_hero");
  const [bannerTypeInput, setBannerTypeInput] = useState("app_section");
  const [bannerTargetInput, setBannerTargetInput] = useState("catalog");
  const [bannerActiveInput, setBannerActiveInput] = useState(true);
  const [storeOpen, setStoreOpen] = useState(true);
  const [allowAddToCart, setAllowAddToCart] = useState(true);
  const [shopLocation, setShopLocation] = useState(STORE_LOCATION_DEFAULT);
  const [shopMapsLocation, setShopMapsLocation] = useState("https://www.google.com/maps/search/?api=1&query=Shiv+Shakti+Flour+Mill+Fazilnagar");
  const [userNavbarLocation, setUserNavbarLocation] = useState(() => localStorage.getItem('shiv_shakti_user_location') || "Fazilnagar");

  const handleBannerFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      showToast("Selected image file is too large (> 8MB). Please choose a smaller image.");
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;
        const maxDim = 800;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        const compressedDataUrl = canvas.toDataURL("image/jpeg", 0.7);
        setBannerImageInput(compressedDataUrl);
        showToast("Image selected & optimized for banner!");
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const fetchUserCurrentLocation = () => {
    if (!navigator.geolocation) {
      showToast("Geolocation is not supported by your browser");
      return;
    }
    showToast("Fetching your current location...");
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lon = position.coords.longitude;
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=14&addressdetails=1`, {
            headers: { 'Accept-Language': 'en' }
          });
          const data = await res.json();
          const addressObj = data.address || {};
          const locality = addressObj.suburb || addressObj.city || addressObj.town || addressObj.village || addressObj.county || "Current Location";
          setUserNavbarLocation(locality);
          localStorage.setItem('shiv_shakti_user_location', locality);
          showToast(`Location updated: ${locality}`);
          if (window.confirm(`Location found: ${locality}. Open in Google Maps?`)) {
            window.open(`https://www.google.com/maps/search/?api=1&query=${lat},${lon}`, '_blank', 'noopener,noreferrer');
          }
        } catch (err) {
          const fallbackStr = `${lat.toFixed(3)}, ${lon.toFixed(3)}`;
          setUserNavbarLocation(fallbackStr);
          localStorage.setItem('shiv_shakti_user_location', fallbackStr);
          showToast(`Location: ${fallbackStr}`);
        }
      },
      (error) => {
        console.error("Geolocation error:", error);
        showToast("Unable to retrieve your location. Check browser permissions.");
      },
      { timeout: 10000, maximumAge: 60000 }
    );
  };
  const [floatingAd, setFloatingAd] = useState(null);
  const [showFloatingAdModal, setShowFloatingAdModal] = useState(true);
  const [heroBanner, setHeroBanner] = useState({
    title: "",
    subtitle: "",
    badgeText: ""
  });
  const [products, setProducts] = useState(INITIAL_PRODUCTS);
  const [coupons, setCoupons] = useState(INITIAL_COUPONS);
  const [orders, setOrders] = useState([]);
  const [cart, setCart] = useState({}); // { productId: qty }
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [heroSlideIndex, setHeroSlideIndex] = useState(0);
  const [heroTouchStartX, setHeroTouchStartX] = useState(0);
  const [heroTouchDeltaX, setHeroTouchDeltaX] = useState(0);
  const [isHeroSwiping, setIsHeroSwiping] = useState(false);

  const handleHeroTouchStart = (e) => {
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    setHeroTouchStartX(clientX);
    setHeroTouchDeltaX(0);
    setIsHeroSwiping(true);
  };

  const handleHeroTouchMove = (e) => {
    if (!isHeroSwiping) return;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    setHeroTouchDeltaX(clientX - heroTouchStartX);
  };

  const handleHeroTouchEnd = () => {
    if (!isHeroSwiping) return;
    setIsHeroSwiping(false);
    const count = bannersList.length || offerBanners.length || 1;
    if (heroTouchDeltaX < -40) {
      setHeroSlideIndex(prev => (prev + 1) % count);
    } else if (heroTouchDeltaX > 40) {
      setHeroSlideIndex(prev => (prev - 1 + count) % count);
    }
    setHeroTouchDeltaX(0);
  };

  useEffect(() => {
    const count = bannersList.length || offerBanners.length || 0;
    if (count <= 1) return;
    const timer = setInterval(() => {
      setHeroSlideIndex(prev => (prev + 1) % count);
    }, 3500);
    return () => clearInterval(timer);
  }, [bannersList.length, offerBanners.length]);

  const [addressesList, setAddressesList] = useState(() => {
    try {
      const saved = localStorage.getItem('shiv_shakti_addresses');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (_e) {}
    return [
      {
        id: 'addr_1',
        title: 'Pankaj Kumar',
        tag: 'DEFAULT',
        type: 'home',
        address: 'Shiv Shakti Flour Mill, Main Road, Fazilnagar, Kushinagar, Uttar Pradesh - 274401',
        phone: '7986543210',
        isDefault: true
      },
      {
        id: 'addr_2',
        title: 'Pankaj Kumar (Shop)',
        tag: 'SHOP',
        type: 'storefront',
        address: 'Shop No. 5, Near Bus Stand, Fazilnagar, Kushinagar, Uttar Pradesh - 274401',
        phone: '7986543210',
        isDefault: false
      },
      {
        id: 'addr_3',
        title: 'Pankaj Kumar (Warehouse)',
        tag: 'WAREHOUSE',
        type: 'warehouse',
        address: 'Backside Old Grain Market, Fazilnagar, Kushinagar, Uttar Pradesh - 274401',
        phone: '7986543210',
        isDefault: false
      }
    ];
  });

  useEffect(() => {
    try {
      localStorage.setItem('shiv_shakti_addresses', JSON.stringify(addressesList));
    } catch (_e) {}
  }, [addressesList]);

  const handleDeleteAddress = (id) => {
    setAddressesList(prev => {
      const updated = prev.filter(a => a.id !== id);
      if (updated.length > 0 && !updated.some(a => a.isDefault)) {
        updated[0].isDefault = true;
        updated[0].tag = 'DEFAULT';
      }
      return updated;
    });
    showToast("Address deleted successfully.");
  };

  const handleSetDefaultAddress = (id) => {
    setAddressesList(prev => prev.map(a => ({
      ...a,
      isDefault: a.id === id,
      tag: a.id === id ? 'DEFAULT' : (a.tag === 'DEFAULT' ? 'HOME' : a.tag)
    })));
    showToast("Default address updated!");
  };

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
  const [notificationModalOpen, setNotificationModalOpen] = useState(false);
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
    let usersFromDb = [];
    let ssUsersFromDb = [];

    const updateCombinedUsers = () => {
      const userMap = new Map();

      const processDoc = (u) => {
        const id = u.userId || u.id || u.uid;
        const email = (u.email || "").trim();
        const phone = (u.phone || u.mobile || "").trim();
        const name = (u.name || u.displayName || "").trim();
        const key = email ? email.toLowerCase() : (id || name);

        if (email.toLowerCase().includes("admin") || (id && id.toLowerCase().includes("admin"))) return;

        userMap.set(key, {
          id: id || key,
          name: name || (email ? email.split("@")[0] : `Customer (${phone})`),
          email: email,
          phone: phone,
          authProvider: u.authProvider || "Google",
          role: u.role || "customer",
          isProfileEdited: Boolean(u.isProfileEdited),
          previousName: u.previousName || ""
        });
      };

      usersFromDb.forEach(processDoc);
      ssUsersFromDb.forEach(processDoc);

      if (Array.isArray(orders)) {
        orders.forEach(o => {
          const email = (o.userEmail || "").trim();
          const phone = (o.userPhone || o.phone || "").trim();
          const name = (o.userName || o.name || "").trim();
          const uid = (o.userId || "").trim();
          const key = email ? email.toLowerCase() : (uid || o.id || o.orderId);

          if (email.toLowerCase().includes("admin") || uid.toLowerCase().includes("admin")) return;

          if (!userMap.has(key) && (email || phone || name)) {
            userMap.set(key, {
              id: uid || `cust_${key}`,
              name: name || (email ? email.split("@")[0] : `Customer (${phone})`),
              email: email,
              phone: phone,
              authProvider: "Order Profile",
              role: "customer"
            });
          }
        });
      }

      const realUsers = Array.from(userMap.values()).filter(u => {
        const notAdmin = !u.email.toLowerCase().includes("admin") && !u.id.toLowerCase().includes("admin");
        const notSyntheticGuest = !(u.id.startsWith("guest") || u.email.startsWith("guest@")) || (Array.isArray(orders) && orders.some(o => (o.userId && o.userId === u.id) || (o.userEmail && o.userEmail.toLowerCase() === u.email.toLowerCase())));
        const hasInfo = Boolean(u.name || u.email || u.phone);
        return notAdmin && notSyntheticGuest && hasInfo;
      });

      setRegisteredUsers(realUsers);
    };

    const unsubUsers = onSnapshot(collection(db, "users"), (snapshot) => {
      usersFromDb = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      updateCombinedUsers();
    }, (err) => console.error("Error listening to users collection:", err));

    const unsubSSUsers = onSnapshot(collection(db, "shiv_shakti_users"), (snapshot) => {
      ssUsersFromDb = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      updateCombinedUsers();
    }, (err) => console.error("Error listening to shiv_shakti_users collection:", err));

    return () => {
      unsubUsers();
      unsubSSUsers();
    };
  }, [db, orders]);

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
      setIsAuthInitializing(false);
      unsubUserDoc();

      if (currentUser && currentUser.uid) {
        setAuthModalOpen(false); // Ensure modal never pops up on reload when user is signed in
        setIsUserDataLoaded(false);
        isUserDataLoadedRef.current = false;

        const docId = getDeterministicUserId(currentUser.uid, currentUser.email, currentUser.phoneNumber);

        syncUserProfileToFirestore(
          currentUser.uid,
          currentUser.displayName || "Valued Customer",
          currentUser.email || "",
          currentUser.phoneNumber || "",
          "Google"
        ).catch(e => console.warn("Background user sync notice:", e));

        unsubUserDoc = onSnapshot(doc(db, "users", docId), (snapshot) => {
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
        setIsAuthInitializing(false);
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

    const unsubBannersCollection = onSnapshot(collection(db, "banners"), (snapshot) => {
      const list = [];
      snapshot.forEach(docSnap => {
        const data = docSnap.data();
        list.push({
          id: docSnap.id,
          slot: data.slot || "top_hero",
          imageUrl: data.imageUrl || data.bannerImageUrl || "",
          title: data.title || "",
          subtitle: data.subtitle || "",
          badgeText: data.badgeText || "",
          buttonText: data.buttonText || data.ctaText || "Shop Now",
          actionType: data.actionType || data.destinationType || "app_section",
          actionTarget: data.actionTarget || data.destinationTarget || "catalog",
          destinationType: data.destinationType || data.actionType || "app_section",
          destinationTarget: data.destinationTarget || data.actionTarget || "catalog",
          order: Number(data.order || 0),
          active: data.active !== false && data.isActive !== false && data.isEnabled !== false
        });
      });
      list.sort((a, b) => a.order - b.order);
      setBannersList(list);
    }, (err) => console.log("Banners collection notice:", err));

    const unsubBanners = onSnapshot(doc(db, "shiv_shakti_config", "banners"), (d) => {
      if (d.exists()) {
        const data = d.data();
        if (Array.isArray(data.banners) && data.banners.length > 0) {
          const activeList = data.banners.filter(b => b.isEnabled !== false && b.active !== false);
          setOfferBanners(activeList);
          const active = activeList[0];
          if (active) {
            setHeroBanner({
              title: active.title || "",
              subtitle: active.subtitle || "",
              badgeText: active.badgeText || "EXPRESS PICKUP IN 30 MINS"
            });
          }
        } else {
          setOfferBanners([]);
          setHeroBanner({ title: "", subtitle: "", badgeText: "" });
        }
      } else {
        setOfferBanners([]);
        setHeroBanner({ title: "", subtitle: "", badgeText: "" });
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
          setHeroBanner({
            title: data.bannerTitle || "",
            subtitle: data.bannerSubtitle || "",
            badgeText: data.bannerBadgeText || ""
          });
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
        if (data.shopMapsLocation) {
          setShopMapsLocation(data.shopMapsLocation);
          setShopLocation(data.shopMapsLocation);
        }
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

    const unsubCategories = onSnapshot(collection(db, "categories"), (snapshot) => {
      if (snapshot.empty && db) {
        INITIAL_CMS_CATEGORIES.forEach(async (cat, idx) => {
          try {
            const catId = cat.id || `cat_${idx + 1}`;
            await setDoc(doc(db, "categories", catId), {
              id: catId,
              name: cat.title || cat.name || "Category",
              imageUrl: cat.imageUrl || "",
              order: idx,
              isActive: cat.active !== false
            }, { merge: true });
          } catch (_e) {}
        });
        setCategoriesList(INITIAL_CMS_CATEGORIES.map((c, idx) => ({
          id: c.id || `cat_${idx + 1}`,
          name: c.title || c.name || "",
          imageUrl: c.imageUrl || "",
          order: idx,
          isActive: c.active !== false
        })));
      } else {
        const loaded = snapshot.docs.map(docSnap => {
          const data = docSnap.data();
          const id = docSnap.id;
          const name = data.name || data.title || "";
          const defaultCat = INITIAL_CMS_CATEGORIES.find(c => (c.title && c.title.toLowerCase() === name.toLowerCase()) || c.id === id);
          return {
            id: id,
            name: name,
            imageUrl: data.imageUrl || defaultCat?.imageUrl || "",
            order: Number(data.order !== undefined ? data.order : (defaultCat?.order || 0)),
            isActive: data.isActive !== false && data.active !== false
          };
        }).filter(c => c.name);
        loaded.sort((a, b) => a.order - b.order);
        setCategoriesList(loaded.length > 0 ? loaded : INITIAL_CMS_CATEGORIES.map((c, idx) => ({
          id: c.id || `cat_${idx + 1}`,
          name: c.title || c.name || "",
          imageUrl: c.imageUrl || "",
          order: idx,
          isActive: c.active !== false
        })));
      }
    }, (err) => {
      console.log("Categories snapshot error:", err);
      setCategoriesList(INITIAL_CMS_CATEGORIES.map((c, idx) => ({
        id: c.id || `cat_${idx + 1}`,
        name: c.title || c.name || "",
        imageUrl: c.imageUrl || "",
        order: idx,
        isActive: c.active !== false
      })));
    });

    return () => {
      unsubProducts();
      unsubFloatingAd();
      unsubBannersCollection();
      unsubBanners();
      unsubConfigMain();
      unsubHomeSections();
      unsubConfigSettings();
      unsubCoupons();
      unsubOrders();
      unsubCategories();
    };
  }, []);

  const handleCategoryImageFileSelect = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    if (file.size > 8 * 1024 * 1024) {
      showToast("Selected image file is too large (> 8MB)");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxDim = 512;
        canvas.width = maxDim;
        canvas.height = maxDim;
        const ctx = canvas.getContext("2d");

        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = (img.height - minDim) / 2;

        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, maxDim, maxDim);

        const compressedDataUrl = canvas.toDataURL("image/jpeg", 0.80);
        setCatImageInput(compressedDataUrl);
        showToast("Category image cropped (1:1 Square) & compressed!");
      };
      img.onerror = () => {
        showToast("Failed to load image file");
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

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

  const [orderSearchQuery, setOrderSearchQuery] = useState("");
  const filteredUserOrders = useMemo(() => {
    if (!orderSearchQuery.trim()) return userOrders;
    const q = orderSearchQuery.trim().toLowerCase();
    return userOrders.filter(o => {
      const id = String(o.orderId || o.id || "").toLowerCase();
      const status = String(o.status || "").toLowerCase();
      return id.includes(q) || status.includes(q);
    });
  }, [userOrders, orderSearchQuery]);

  const handleReorder = (order) => {
    const itemsList = getOrderItemsList(order);
    if (!itemsList || itemsList.length === 0) {
      showToast("No items found to reorder.");
      return;
    }
    itemsList.forEach(item => {
      const prod = products.find(p => p.id === item.id || p.name === item.name) || {
        id: item.id || item.name,
        name: item.name,
        storePrice: item.price || 100,
        unit: item.unit || "1 pc"
      };
      for (let i = 0; i < (item.qty || 1); i++) {
        addToCart(prod);
      }
    });
    showToast("Order items added to your bag!");
    setCurrentTab('cart');
  };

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

    const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!googleClientId) {
      console.warn("[Google Auth Notice] VITE_GOOGLE_CLIENT_ID is not explicitly defined. Using Firebase Auth provider default.");
    }

    isGoogleLoadingRef.current = true;
    setIsGoogleLoading(true);
    setAuthError("");

    try {
      if (!auth) {
        throw new Error("Firebase Auth is not initialized. Please check your Firebase configuration.");
      }

      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      if (googleClientId) {
        provider.setCustomParameters({ client_id: googleClientId });
      }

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
        console.error("Google Sign-In error details [Code:", err.code, "Message:", err.message, "]:", err);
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

  const seedDefaultStoreSectionsToFirestore = async () => {
    try {
      if (!db) {
        showToast("Firestore db instance not available");
        return;
      }
      for (const b of DEFAULT_BANNERS) {
        await setDoc(doc(db, "home_banners", b.id), b, { merge: true });
        await setDoc(doc(db, "banners", b.id), b, { merge: true });
      }
      for (const brand of INITIAL_CMS_BRANDS) {
        await setDoc(doc(db, "home_brands", brand.id), brand, { merge: true });
      }
      for (const cat of INITIAL_CMS_CATEGORIES) {
        await setDoc(doc(db, "home_categories", cat.id), cat, { merge: true });
      }
      for (const p of INITIAL_PRODUCTS) {
        await setDoc(doc(db, "shiv_shakti_products", p.id || p.productId), p, { merge: true });
        await setDoc(doc(db, "products", p.id || p.productId), p, { merge: true });
      }
      showToast("🌱 Default store sections & products seeded to Firestore!");
    } catch (err) {
      console.error("Error seeding default store sections:", err);
      showToast("Seeding failed: " + (err.message || err));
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
    <div className={`min-h-screen flex flex-col transition-colors duration-300 ${
      isDarkMode ? 'bg-[#141210] text-[#f5f2eb]' : 'bg-[#ECFDF5] text-[#111827]'
    } overflow-x-hidden font-instrument ${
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

      {/* 1. PRIMARY BRAND BAR (Deep Emerald in Light Mode) */}
      <header className={`sticky top-0 z-50 flex-shrink-0 w-full shadow-2xl transition-colors duration-300 ${
        isDarkMode ? 'bg-[#18191c] text-[#f5f2eb]' : 'bg-[#047857] text-white'
      }`}>
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 md:px-8 py-3 space-y-2.5">
          <div className="flex items-center justify-between gap-4">
            {/* Store Identity with Project logo.png & Title */}
            <div className="flex items-center space-x-3 min-w-0 cursor-pointer" onClick={() => setCurrentTab('home')}>
              <div className="w-9 h-9 rounded-full bg-white p-0.5 flex items-center justify-center overflow-hidden shadow-2xs flex-shrink-0">
                <img src="/logo.png" alt="Shiv Shakti Logo" className="w-full h-full object-contain" />
              </div>
              <div className="min-w-0 overflow-visible max-w-[240px] sm:max-w-xs">
                <h1 className="font-serif font-extrabold text-xs sm:text-sm leading-snug tracking-wide text-[#FBBF24]">
                  Shiv Shakti <span className="text-white font-normal text-[11px] sm:text-xs">Flour Mill & Masala Centre</span>
                </h1>
                <p className="text-[7.5px] sm:text-[8.5px] uppercase tracking-widest truncate mt-0.5 text-emerald-100">
                  Fresh Chakki Milled & Pure Spices
                </p>
              </div>
            </div>

            {/* Desktop Navigation Links */}
            <nav className="hidden md:flex items-center space-x-6 text-xs font-extrabold text-white" aria-label="Desktop Navigation">
              <button onClick={() => setCurrentTab('home')} className={`transition cursor-pointer hover:text-[#FBBF24] ${currentTab === 'home' ? 'text-[#FBBF24] underline underline-offset-4 font-black' : 'text-white'}`}>Home</button>
              <button onClick={() => setCurrentTab('catalog')} className={`transition cursor-pointer hover:text-[#FBBF24] ${currentTab === 'catalog' ? 'text-[#FBBF24] underline underline-offset-4 font-black' : 'text-white'}`}>Categories</button>
              <button onClick={() => setCurrentTab('orders')} className={`transition cursor-pointer hover:text-[#FBBF24] ${currentTab === 'orders' ? 'text-[#FBBF24] underline underline-offset-4 font-black' : 'text-white'}`}>Orders</button>
              <button onClick={() => setCurrentTab('cart')} className={`transition relative cursor-pointer hover:text-[#FBBF24] flex items-center space-x-1 ${currentTab === 'cart' ? 'text-[#FBBF24] underline underline-offset-4 font-black' : 'text-white'}`}>
                <span>Cart</span>
                {cartItemCount > 0 && <span className="bg-amber-400 text-[#141210] text-[9px] px-1.5 py-0.2 rounded-full font-mono-num font-bold">{cartItemCount}</span>}
              </button>
            </nav>

            {/* Right Top Actions (Location Fazilnagar & Profile / Wishlist) */}
            <div className="flex items-center space-x-3">
              <div
                onClick={fetchUserCurrentLocation}
                title="Click to fetch your current location & view on Google Maps"
                className="hidden sm:flex items-center space-x-1 text-xs bg-white/10 px-2.5 py-1 rounded-full text-white font-bold cursor-pointer hover:bg-white/20 transition"
              >
                <span className="material-symbols-outlined text-sm text-[#FBBF24]">location_on</span>
                <span>{userNavbarLocation}</span>
              </div>



              {/* Notification Button in Navbar */}
              <button
                type="button"
                onClick={() => setNotificationModalOpen(true)}
                className="p-1.5 rounded-full transition cursor-pointer relative flex items-center justify-center hover:bg-white/10 text-white"
                title="Notifications"
              >
                <span className="material-symbols-outlined text-base">notifications</span>
                {userOrders.length > 0 && (
                  <span className="absolute -top-1 -right-1 bg-amber-400 text-[#141210] text-[8px] font-black px-1.5 py-0.2 rounded-full font-mono-num animate-pulse">
                    {userOrders.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setCurrentTab('wishlist')}
                className="p-1.5 rounded-full transition cursor-pointer relative flex items-center justify-center hover:bg-white/10 text-white"
                title="Wishlist"
              >
                <span className="material-symbols-outlined text-base">favorite</span>
                {wishlist.size > 0 && (
                  <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[8px] font-bold px-1.5 py-0.2 rounded-full font-mono-num">
                    {wishlist.size}
                  </span>
                )}
              </button>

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
                  className="w-8 h-8 rounded-full font-extrabold text-xs flex items-center justify-center shadow cursor-pointer transition bg-white text-[#047857] border border-white/40 hover:bg-slate-100"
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
                  <div className="absolute right-0 mt-2 w-80 rounded-3xl shadow-2xl p-4 z-50 bg-white text-slate-900 border-0">
                    {/* Profile Header Summary Card */}
                    <div className="bg-[#FBF8F3] rounded-2xl p-3.5 mb-3 flex items-center justify-between border-0 shadow-xs">
                      <div className="flex items-center space-x-3">
                        <div className="w-12 h-12 rounded-2xl bg-[#047857] text-white font-serif font-extrabold flex items-center justify-center text-base shadow-sm">
                          {avatarInitial || "SS"}
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-serif font-bold text-xs sm:text-sm text-slate-900 truncate">
                            {profileName || user.displayName || "Valued Customer"}
                          </h4>
                          <p className="text-[10px] text-slate-500 truncate mt-0.5">
                            {profilePhone || user.email || "+91 9876543210"}
                          </p>
                          <span className="inline-block bg-[#047857]/10 text-[#047857] text-[8px] font-black px-2 py-0.5 rounded-full mt-1 uppercase tracking-wider">
                            Chakki Club Member
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={() => { setUserMenuOpen(false); setProfileModalOpen(true); }}
                        className="w-8 h-8 rounded-full bg-emerald-50 text-[#047857] hover:bg-emerald-100 flex items-center justify-center transition cursor-pointer"
                        title="Edit Profile"
                      >
                        <span className="material-symbols-outlined text-sm">edit</span>
                      </button>
                    </div>

                    {/* Admin Panel Button */}
                    <button
                      onClick={() => { setUserMenuOpen(false); setAdminPanelModalOpen(true); }}
                      className="w-full bg-[#ECFDF5] hover:bg-emerald-100 text-[#047857] rounded-xl p-2.5 text-xs font-extrabold flex items-center justify-between transition cursor-pointer mb-2.5 border-0"
                    >
                      <div className="flex items-center space-x-2">
                        <span className="material-symbols-outlined text-base">admin_panel_settings</span>
                        <span>Admin Panel</span>
                      </div>
                      <span className="material-symbols-outlined text-sm">chevron_right</span>
                    </button>

                    {/* Action List Items */}
                    <div className="space-y-1 text-xs font-semibold text-slate-800">
                      <div
                        onClick={() => { setUserMenuOpen(false); setCurrentTab('addresses'); }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 flex items-center justify-between cursor-pointer transition"
                      >
                        <div className="flex items-center space-x-2.5">
                          <span className="material-symbols-outlined text-slate-500 text-base">location_on</span>
                          <span>My Addresses</span>
                        </div>
                        <span className="text-[10px] text-slate-400 font-medium truncate max-w-[120px]">{profileAddress || "Set Address"}</span>
                      </div>

                      <div
                        onClick={() => { setUserMenuOpen(false); showToast("Counter Pickup: Cash, UPI & Cards accepted at store."); }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 flex items-center justify-between cursor-pointer transition"
                      >
                        <div className="flex items-center space-x-2.5">
                          <span className="material-symbols-outlined text-slate-500 text-base">account_balance_wallet</span>
                          <span>Payments & Wallet</span>
                        </div>
                        <span className="text-[10px] text-emerald-600 font-bold">UPI / Cash</span>
                      </div>

                      <div
                        onClick={() => { setUserMenuOpen(false); setProfileModalOpen(true); }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 flex items-center justify-between cursor-pointer transition"
                      >
                        <div className="flex items-center space-x-2.5">
                          <span className="material-symbols-outlined text-slate-500 text-base">settings</span>
                          <span>Settings</span>
                        </div>
                        <span className="material-symbols-outlined text-slate-400 text-sm">chevron_right</span>
                      </div>

                      <div
                        onClick={() => { setUserMenuOpen(false); setCurrentTab('support'); }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 flex items-center justify-between cursor-pointer transition"
                      >
                        <div className="flex items-center space-x-2.5">
                          <span className="material-symbols-outlined text-slate-500 text-base">support_agent</span>
                          <span>Help & Support</span>
                        </div>
                        <span className="material-symbols-outlined text-slate-400 text-sm">chevron_right</span>
                      </div>

                      <div
                        onClick={() => { setUserMenuOpen(false); setCurrentTab('about'); }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 flex items-center justify-between cursor-pointer transition"
                      >
                        <div className="flex items-center space-x-2.5">
                          <span className="material-symbols-outlined text-slate-500 text-base">info</span>
                          <span>About Us</span>
                        </div>
                        <span className="text-[10px] text-slate-400 font-medium">v1.0.2</span>
                      </div>
                    </div>

                    {/* Logout Button & Version */}
                    <div className="pt-3 mt-2 border-t border-slate-100 space-y-2">
                      <button
                        onClick={() => { setUserMenuOpen(false); handleLogout(); }}
                        className="w-full bg-[#047857] hover:bg-[#065f46] text-white rounded-full py-2.5 text-xs font-extrabold tracking-wider uppercase transition shadow-sm cursor-pointer border-0 outline-none flex items-center justify-center space-x-2"
                      >
                        <span className="material-symbols-outlined text-base">logout</span>
                        <span>Logout</span>
                      </button>
                      <p className="text-[10px] text-slate-400 text-center font-mono">App Version 1.0.2 (SSFMC)</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Full-width rounded white search input */}
          <form onSubmit={handleSearchSubmit} className="relative flex items-center w-full rounded-full bg-white shadow-sm overflow-hidden px-3 py-1.5 border-0 outline-none">
            <span className="material-symbols-outlined inline-flex items-center justify-center text-base pr-2 text-slate-400">search</span>
            <input
              type="text"
              placeholder="Search fresh Atta, Spices & Oils..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-transparent px-1 py-0.5 focus:outline-none text-xs text-slate-900 placeholder-slate-400 border-0 outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="text-xs px-2 font-bold text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            )}
            <button
              type="submit"
              className="bg-[#D97706] hover:bg-[#B45309] text-white px-3.5 py-1.5 rounded-full text-xs font-bold transition shadow-xs cursor-pointer"
            >
              Search
            </button>
          </form>
        </div>
      </header>

      {/* Location / Pickup Strip (Sub-Bar) */}
      <div
        onClick={() => {
          const mapUrl = shopMapsLocation || "https://www.google.com/maps/search/?api=1&query=Shiv+Shakti+Flour+Mill+Fazilnagar";
          window.open(mapUrl, "_blank", "noopener,noreferrer");
        }}
        className={`w-full py-1.5 px-4 sm:px-8 text-xs font-bold flex items-center justify-between shadow-2xs z-40 transition-colors cursor-pointer hover:opacity-90 ${
          isDarkMode ? 'bg-[#1C1D21] text-[#E5BC69]' : 'bg-[#DCE9FA] text-[#0C4A8E]'
        }`}
        title="Click to view Store Pickup Location on Google Maps"
      >
        <div className="flex items-center space-x-1.5 min-w-0 truncate">
          <span className="material-symbols-outlined text-sm shrink-0">location_on</span>
          <span className="truncate">Pickup Location: <b>{shopLocation || "Main Market, Fazilnagar, Kushinagar • 274401"}</b></span>
        </div>
        <span className="underline text-[11px] font-extrabold shrink-0 ml-2">Open Maps ↗</span>
      </div>

      {/* Store Closed Warning Banner */}
      {!storeOpen && (
        <div className="bg-rose-600 text-white px-4 py-2 text-center text-xs font-medium flex items-center justify-center space-x-2 flex-shrink-0">
          <span className="material-symbols-outlined text-base">warning</span>
          <span>Store is currently CLOSED. New pickup orders are temporarily disabled.</span>
        </div>
      )}

      {/* Main Container */}
      <main className={`flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 md:px-8 py-4 overflow-x-hidden ${
        currentTab === 'catalog' ? 'min-h-0 h-full flex flex-col overflow-hidden pb-0' : 'pb-32 md:pb-12'
      }`}>
        {/* HOME TAB - Deep Emerald & Soft Mint Light Mode */}
        {currentTab === 'home' && (
          isLoading ? (
            <div className="space-y-4 animate-pulse">
              <div className="bg-white p-6 sm:p-8 rounded-3xl h-64 shadow-sm flex flex-col justify-center space-y-4">
                <div className="h-4 w-32 bg-slate-200 rounded-full"></div>
                <div className="h-8 w-3/4 bg-slate-200 rounded-xl"></div>
                <div className="h-4 w-1/2 bg-slate-200 rounded-lg"></div>
              </div>
            </div>
          ) : (
            <div className="space-y-4 transition-all duration-300 ease-out opacity-100 translate-y-0 pb-16">
              {/* Hero Carousel Banner */}
              {(() => {
                const activePublishedBanners = (() => {
                  const list = [];
                  if (Array.isArray(bannersList) && bannersList.length > 0) {
                    bannersList.forEach(b => {
                      if (b.active !== false && b.isActive !== false && b.isEnabled !== false && (b.imageUrl || b.bannerImageUrl)) {
                        list.push({
                          id: b.id,
                          title: b.title || "",
                          subtitle: b.subtitle || "",
                          badgeText: b.badgeText || "",
                          buttonText: b.buttonText || b.ctaText || "Shop Now",
                          actionTarget: b.actionTarget || b.destinationTarget || "catalog",
                          image: resolveMediaSrc(b.imageUrl || b.bannerImageUrl)
                        });
                      }
                    });
                  }
                  if (list.length === 0 && Array.isArray(offerBanners) && offerBanners.length > 0) {
                    offerBanners.forEach((b, idx) => {
                      if (b.isEnabled !== false && b.active !== false && (b.imageUrl || b.bannerImageUrl)) {
                        list.push({
                          id: b.id || `ob_${idx}`,
                          title: b.title || "",
                          subtitle: b.subtitle || "",
                          badgeText: b.badgeText || "",
                          buttonText: b.buttonText || b.ctaText || "Shop Now",
                          actionTarget: b.actionTarget || b.destinationTarget || "catalog",
                          image: resolveMediaSrc(b.imageUrl || b.bannerImageUrl)
                        });
                      }
                    });
                  }
                  return list;
                })();

                if (activePublishedBanners.length === 0) return null;

                const currentSlide = activePublishedBanners[heroSlideIndex % activePublishedBanners.length] || activePublishedBanners[0];
                const hasText = currentSlide.title || currentSlide.subtitle;

                const handleBannerTargetClick = (slide) => {
                  const target = (slide.actionTarget || slide.destinationTarget || "catalog").trim();
                  const targetLower = target.toLowerCase();
                  setSearchQuery("");

                  if (targetLower === "catalog" || targetLower === "all" || targetLower === "store") {
                    setSelectedCategory("All");
                    setSelectedSubCategory("All");
                    setOnlyClearanceFilter(false);
                  } else if (targetLower === "clearance" || targetLower.includes("clearance") || targetLower.includes("discount")) {
                    setOnlyClearanceFilter(true);
                    setSelectedCategory("All");
                  } else if (targetLower === "express_pickup" || targetLower.includes("express")) {
                    setExpressPickupOnly(true);
                    setSelectedCategory("All");
                  } else if (targetLower === "fresh_flour" || targetLower.includes("flour") || targetLower.includes("chakki")) {
                    setSelectedCategory("Atta, Rice & Dal");
                  } else if (targetLower === "cart" || targetLower === "bag") {
                    setIsCartOpen(true);
                    return;
                  } else {
                    setSelectedCategory(target);
                    setSelectedSubCategory("All");
                  }

                  const el = document.getElementById("catalog-section") || document.getElementById("main-catalog");
                  if (el) {
                    el.scrollIntoView({ behavior: 'smooth' });
                  } else {
                    window.scrollTo({ top: 500, behavior: 'smooth' });
                  }
                };

                return (
                  <section
                    onTouchStart={handleHeroTouchStart}
                    onTouchMove={handleHeroTouchMove}
                    onTouchEnd={handleHeroTouchEnd}
                    onMouseDown={handleHeroTouchStart}
                    onMouseMove={handleHeroTouchMove}
                    onMouseUp={handleHeroTouchEnd}
                    onMouseLeave={handleHeroTouchEnd}
                    onClick={() => handleBannerTargetClick(currentSlide)}
                    style={{ touchAction: 'pan-y' }}
                    className="relative overflow-hidden rounded-3xl shadow-sm min-h-[240px] sm:min-h-[300px] flex items-center p-6 sm:p-8 bg-white border-0 my-2 select-none cursor-pointer"
                  >
                    {/* Horizontal Sliding Track of Background Images */}
                    <div
                      className="absolute inset-0 flex w-full h-full"
                      style={{
                        transform: `translateX(calc(-${(heroSlideIndex % activePublishedBanners.length) * 100}% + ${heroTouchDeltaX}px))`,
                        transition: isHeroSwiping ? 'none' : 'transform 500ms ease-out'
                      }}
                    >
                      {activePublishedBanners.map((slide) => (
                        <div key={slide.id} className="relative min-w-full h-full flex-shrink-0">
                          <img
                            src={slide.image}
                            alt={slide.title || "Banner"}
                            className="w-full h-full object-cover border-0 opacity-100"
                            onError={(e) => {
                              e.target.onerror = null;
                              e.target.src = "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=1200";
                            }}
                          />
                        </div>
                      ))}
                    </div>

                    {hasText ? (
                      <>
                        {/* Dark Gradient Overlay for Text Scrim */}
                        <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/35 to-transparent pointer-events-none" />

                        {/* Top-Right Badges */}
                        {currentSlide.badgeText && (
                          <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20 flex flex-col items-end space-y-1.5 pointer-events-auto">
                            <span className="bg-[#FEF3C7] text-[#B45309] text-[9.5px] sm:text-xs font-black px-3 py-1.5 rounded-full shadow-2xs border-0 outline-none whitespace-nowrap">
                              {currentSlide.badgeText}
                            </span>
                          </div>
                        )}

                        {/* Overlaid Banner Content */}
                        <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-6 items-center w-full pointer-events-auto">
                          <div className="space-y-3">
                            <span className="text-emerald-300 italic font-serif text-xs sm:text-sm font-bold block">
                              Farm-Fresh & Pure
                            </span>

                            {currentSlide.title && (
                              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-black leading-tight tracking-tight text-white">
                                {currentSlide.title}
                              </h2>
                            )}

                            {currentSlide.subtitle && (
                              <p className="text-xs sm:text-sm text-white/90 font-semibold leading-relaxed max-w-lg">
                                {currentSlide.subtitle}
                              </p>
                            )}

                            <div className="pt-2 flex items-center space-x-4">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleBannerTargetClick(currentSlide);
                                }}
                                className="font-extrabold text-xs px-6 py-2.5 sm:px-6 sm:py-3 rounded-full uppercase tracking-wider transition transform hover:scale-105 shadow-md cursor-pointer inline-flex items-center space-x-2 text-white bg-[#047857] hover:bg-[#065f46] border-0 outline-none"
                              >
                                <span>{currentSlide.buttonText || "Shop Now"}</span>
                                <span className="material-symbols-outlined text-sm">arrow_forward</span>
                              </button>

                              {activePublishedBanners.length > 1 && (
                                <div className="flex items-center space-x-1.5">
                                  {activePublishedBanners.map((_, idx) => (
                                    <span
                                      key={idx}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setHeroSlideIndex(idx);
                                      }}
                                      className={`inline-block rounded-full transition-all cursor-pointer ${
                                        idx === (heroSlideIndex % activePublishedBanners.length) ? 'w-2.5 h-2.5 bg-white' : 'w-1.5 h-1.5 bg-white/50'
                                      }`}
                                      title={`Slide ${idx + 1}`}
                                    />
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </>
                    ) : (
                      /* Standalone Image-Only Banner Slide */
                      <div className="relative z-10 w-full h-full flex items-end justify-between pointer-events-auto">
                        <div className="ml-auto">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleBannerTargetClick(currentSlide);
                            }}
                            className="font-extrabold text-xs px-5 py-2 rounded-full uppercase tracking-wider shadow-md cursor-pointer inline-flex items-center space-x-1.5 text-white bg-[#047857]/90 hover:bg-[#047857] border-0 outline-none"
                          >
                            <span>{currentSlide.buttonText || "Shop Now"}</span>
                            <span className="material-symbols-outlined text-sm">arrow_forward</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </section>
                );
              })()}

              {/* Carousel Indicator Dots */}
              {(() => {
                const carousels = (bannersList.length > 0 ? bannersList : DEFAULT_BANNERS).filter(b => b.active !== false && b.slot === "carousel");
                if (carousels.length <= 1) return null;
                return (
                  <div className="flex items-center justify-center space-x-1.5 pt-1">
                    {carousels.map((_, idx) => (
                      <span
                        key={idx}
                        onClick={() => setCarouselSlideIndex(idx)}
                        className={`inline-block rounded-full transition-all cursor-pointer ${
                          idx === (carouselSlideIndex % carousels.length)
                            ? 'w-2.5 h-2.5 bg-[#047857]'
                            : 'w-1.5 h-1.5 bg-slate-300'
                        }`}
                      />
                    ))}
                  </div>
                );
              })()}

              {/* Single Horizontal Auto-Scrolling Coupon Strip */}
              {(() => {
                const activeCoupons = (coupons || []).filter(c => c.isActive !== false);
                if (activeCoupons.length === 0) return null;

                return (
                  <div className="w-full my-3 space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <div className="flex items-center space-x-1.5">
                        <span className="text-base">🎟️</span>
                        <h3 className="text-xs sm:text-sm font-serif font-extrabold uppercase tracking-wider text-slate-900">
                          Active Store Offers & Coupons ({activeCoupons.length})
                        </h3>
                      </div>
                      <span className="text-[10px] font-bold text-slate-500">Tap to copy & apply</span>
                    </div>

                    <div
                      id="coupon-scroll-container"
                      onMouseEnter={() => setIsCouponHovered(true)}
                      onMouseLeave={() => setIsCouponHovered(false)}
                      onTouchStart={() => setIsCouponHovered(true)}
                      onTouchEnd={() => setIsCouponHovered(false)}
                      className="flex flex-nowrap items-stretch gap-3 overflow-x-auto no-scrollbar scroll-smooth w-full pb-1"
                    >
                      {activeCoupons.map((c) => {
                        const code = String(c.code || "SHAKTI50").trim().toUpperCase();
                        const discountVal = c.discountType === "FLAT" || c.discountType === "flat"
                          ? `₹${c.discountValue || 50} OFF`
                          : `${c.discountValue || 10}% OFF`;
                        const minSpend = c.minSubtotal ? `Min. order ₹${c.minSubtotal}` : "No min order";
                        const scopeLabel = c.applicableItemsLabel || c.applicableCategory || "All Store Items";

                        return (
                          <div
                            key={c.id || code}
                            onClick={() => {
                              if (navigator.clipboard?.writeText) {
                                navigator.clipboard.writeText(code);
                              }
                              setAppliedCouponCode(code);
                              setCouponSuccess(`Coupon ${code} applied successfully!`);
                              showToast(`Coupon ${code} copied & applied!`);
                            }}
                            className="w-[270px] sm:w-[310px] shrink-0 p-3.5 rounded-2xl bg-white border border-emerald-200 hover:border-[#047857] shadow-sm hover:shadow-md cursor-pointer transition-all duration-200 flex flex-col justify-between space-y-2 group"
                          >
                            <div className="flex items-center justify-between">
                              <span className="bg-[#FEF3C7] text-[#B45309] border border-[#F59E0B] text-xs font-mono font-black px-2.5 py-1 rounded-lg tracking-wider shadow-2xs">
                                🏷️ {code}
                              </span>
                              <span className="text-[#047857] font-black text-xs sm:text-sm">
                                {discountVal}
                              </span>
                            </div>

                            <div className="space-y-1">
                              <div className="flex items-center space-x-1.5">
                                <span className="bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] text-[9.5px] font-extrabold px-2 py-0.5 rounded-md truncate max-w-[200px]">
                                  {scopeLabel}
                                </span>
                              </div>
                              <p className="text-slate-600 text-[11px] font-semibold line-clamp-1">
                                {minSpend} • Valid on {scopeLabel}
                              </p>
                            </div>

                            <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[11px]">
                              <span className="text-slate-500 font-bold group-hover:text-[#047857] transition">
                                {appliedCouponCode === code ? "✓ Applied" : "Tap to apply"}
                              </span>
                              <span className="inline-flex items-center space-x-1 bg-[#047857] group-hover:bg-[#065f46] text-white font-extrabold px-3 py-1 rounded-xl shadow-xs transition">
                                <span>{appliedCouponCode === code ? "Applied ✓" : "Apply Coupon"}</span>
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Dynamic Admin-Configured Shop Sections */}
              {(() => {
                const activeSections = (homeSections || [])
                  .filter(s => s.isActive !== false)
                  .sort((a, b) => (a.position || 0) - (b.position || 0));

                const activeCategories = (categoriesList && categoriesList.length > 0)
                  ? categoriesList.filter(c => c.isActive !== false).sort((a, b) => (a.order || 0) - (b.order || 0))
                  : INITIAL_CMS_CATEGORIES.map((c, idx) => ({ id: c.id || `c_${idx}`, name: c.title || c.name, imageUrl: c.imageUrl, isActive: true, order: idx }));

                if (activeSections.length > 0) {
                  return activeSections.map((sec) => {
                    const isCategoryType = String(sec.type || "ITEM").toUpperCase() === "CATEGORY";

                    if (isCategoryType) {
                      return (
                        <div key={sec.id} className="w-full space-y-2.5 my-2">
                          <div className="flex items-center justify-between">
                            <h3 className="text-xs sm:text-sm font-serif font-extrabold uppercase tracking-wider text-slate-900">
                              {sec.title || "Categories"}
                            </h3>
                            <button
                              onClick={() => { setSelectedCategory("All"); setCurrentTab('catalog'); }}
                              className="text-[#047857] font-bold text-xs hover:underline flex items-center space-x-0.5 cursor-pointer"
                            >
                              <span>View All</span>
                              <span className="material-symbols-outlined text-sm">arrow_forward</span>
                            </button>
                          </div>

                          <div className="flex flex-nowrap overflow-x-auto gap-3 sm:gap-4 pb-1 no-scrollbar items-stretch">
                            {activeCategories.map(cat => (
                              <div
                                key={cat.id || cat.name}
                                onClick={() => { setSelectedCategory(cat.name || cat.title); setCurrentTab('catalog'); }}
                                className="w-[90px] sm:w-[110px] shrink-0 p-2.5 rounded-2xl bg-white shadow-sm cursor-pointer hover:scale-105 transition flex flex-col items-center justify-between text-center border-0 group"
                              >
                                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-[#ECFDF5] flex items-center justify-center overflow-hidden mb-2 border-0 p-1 aspect-square">
                                  {cat.imageUrl ? (
                                    <img
                                      src={resolveMediaSrc(cat.imageUrl)}
                                      alt={cat.name || cat.title}
                                      className="w-full h-full object-cover rounded-lg group-hover:scale-105 transition duration-300 aspect-square"
                                      onError={(e) => {
                                        e.target.onerror = null;
                                        e.target.src = DEFAULT_FALLBACK_IMAGE;
                                      }}
                                    />
                                  ) : (
                                    <span className="text-2xl">🌾</span>
                                  )}
                                </div>
                                <span className="text-[10px] sm:text-xs font-bold leading-tight text-[#0F172A] line-clamp-2">
                                  {cat.name || cat.title}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    } else {
                      const contentIds = sec.contentIds || [];
                      const matchedProducts = products.filter(p => {
                        if (contentIds.length === 0) return true;
                        return contentIds.some(idOrName => {
                          const target = String(idOrName).toLowerCase().trim();
                          if (!target) return false;
                          return (
                            String(p.id || p.productId || "").toLowerCase() === target ||
                            String(p.name || "").toLowerCase().includes(target) ||
                            String(p.category || "").toLowerCase().includes(target) ||
                            String(p.subCategory || "").toLowerCase().includes(target)
                          );
                        });
                      });
                      const sectionProducts = matchedProducts.length > 0 ? matchedProducts : products.slice(0, 6);

                      return (
                        <div key={sec.id} className="w-full space-y-3 my-3">
                          <div className="flex items-center justify-between">
                            <h3 className="text-xs sm:text-lg font-serif font-extrabold text-slate-900 uppercase tracking-wider">
                              {sec.title || "Featured Specials"}
                            </h3>
                            <button
                              onClick={() => setCurrentTab('catalog')}
                              className="text-[#047857] font-bold text-xs hover:underline flex items-center space-x-0.5 cursor-pointer"
                            >
                              <span>Explore Catalog</span>
                              <span className="material-symbols-outlined text-sm">arrow_forward</span>
                            </button>
                          </div>

                          <div className="product-grid">
                            {sectionProducts.slice(0, 6).map(product => (
                              <ProductCardItem
                                key={product.id || product.productId || product.name}
                                product={product}
                                cart={cart}
                                addToCart={addToCart}
                                removeFromCart={removeFromCart}
                                storeOpen={storeOpen}
                                wishlist={wishlist}
                                toggleWishlist={toggleWishlist}
                                isDarkMode={false}
                              />
                            ))}
                          </div>
                        </div>
                      );
                    }
                  });
                }

                // Fallback default layout
                return (
                  <>
                    <div className="w-full space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs sm:text-sm font-serif font-extrabold uppercase tracking-wider text-slate-900">
                          Categories
                        </h3>
                        <button
                          onClick={() => { setSelectedCategory("All"); setCurrentTab('catalog'); }}
                          className="text-[#047857] font-bold text-xs hover:underline flex items-center space-x-0.5 cursor-pointer"
                        >
                          <span>View All</span>
                          <span className="material-symbols-outlined text-sm">arrow_forward</span>
                        </button>
                      </div>

                      <div className="flex flex-nowrap overflow-x-auto gap-3 sm:gap-4 pb-1 no-scrollbar items-stretch">
                        {activeCategories.map(cat => (
                          <div
                            key={cat.id || cat.name}
                            onClick={() => { setSelectedCategory(cat.name || cat.title); setCurrentTab('catalog'); }}
                            className="w-[90px] sm:w-[110px] shrink-0 p-2.5 rounded-2xl bg-white shadow-sm cursor-pointer hover:scale-105 transition flex flex-col items-center justify-between text-center border-0 group"
                          >
                            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-[#ECFDF5] flex items-center justify-center overflow-hidden mb-2 border-0 p-1 aspect-square">
                              {cat.imageUrl ? (
                                <img
                                  src={resolveMediaSrc(cat.imageUrl)}
                                  alt={cat.name || cat.title}
                                  className="w-full h-full object-cover rounded-lg group-hover:scale-105 transition duration-300 aspect-square"
                                  onError={(e) => {
                                    e.target.onerror = null;
                                    e.target.src = DEFAULT_FALLBACK_IMAGE;
                                  }}
                                />
                              ) : (
                                <span className="text-2xl">🌾</span>
                              )}
                            </div>
                            <span className="text-[10px] sm:text-xs font-bold leading-tight text-[#0F172A] line-clamp-2">
                              {cat.name || cat.title}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="w-full space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs sm:text-lg font-serif font-extrabold text-slate-900 uppercase tracking-wider">
                          Featured & Clearance Specials
                        </h3>
                        <button
                          onClick={() => setCurrentTab('catalog')}
                          className="text-[#047857] font-bold text-xs hover:underline flex items-center space-x-0.5 cursor-pointer"
                        >
                          <span>Explore Catalog</span>
                          <span className="material-symbols-outlined text-sm">arrow_forward</span>
                        </button>
                      </div>

                      <div className="product-grid">
                        {products.slice(0, 6).map(product => (
                          <ProductCardItem
                            key={product.id || product.productId || product.name}
                            product={product}
                            cart={cart}
                            addToCart={addToCart}
                            removeFromCart={removeFromCart}
                            storeOpen={storeOpen}
                            wishlist={wishlist}
                            toggleWishlist={toggleWishlist}
                            isDarkMode={false}
                          />
                        ))}
                      </div>
                    </div>
                  </>
                );
              })()}

              {/* Footer */}
              <footer className="p-6 md:p-10 text-center mt-12 space-y-4 w-full bg-white text-slate-900 border-t border-slate-200 rounded-2xl shadow-sm">
                <div className="max-w-[1280px] mx-auto space-y-4">
                  <div className="flex flex-col items-center justify-center space-y-1">
                    <h4 className="font-serif font-extrabold text-sm sm:text-base text-[#047857]">{STORE_NAME}</h4>
                    <p className="text-[10px] sm:text-xs text-slate-600">
                      Main Market, Sector 18 • Counter pickup daily 7 AM – 9 PM
                    </p>
                  </div>
                  <div className="w-full h-px bg-slate-200 my-3"></div>
                  <div className="flex flex-wrap justify-center gap-6 items-center">
                    <button onClick={() => setTermsModalOpen(true)} className="flex items-center space-x-1.5 text-[#047857] hover:underline transition-colors cursor-pointer">
                      <span className="material-symbols-outlined text-[14px]">description</span>
                      <span className="text-[10px] sm:text-xs font-bold text-slate-900">Terms & Conditions</span>
                    </button>
                    <button onClick={() => setPrivacyModalOpen(true)} className="flex items-center space-x-1.5 text-[#047857] hover:underline transition-colors cursor-pointer">
                      <span className="material-symbols-outlined text-[14px]">security</span>
                      <span className="text-[10px] sm:text-xs font-bold text-slate-900">Privacy Policy</span>
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-500 pt-2">© {new Date().getFullYear()} Shiv Shakti Flour Mill & Masala Centre. All rights reserved.</p>
                </div>
              </footer>
            </div>
          )
        )}

        {/* CATALOG / CATEGORIES TAB - Deep Emerald & Soft Mint Light Mode */}
        {currentTab === 'catalog' && (
          <div className="flex flex-col h-[100dvh] max-h-[100dvh] overflow-hidden bg-[#ECFDF5] text-slate-900">
            {/* Top Header Bar (Clean Light Surface #ECFDF5, zero green background block, zero hard borders) */}
            <header className="bg-[#ECFDF5] text-[#0F172A] px-4 pt-3 pb-3 flex-shrink-0 space-y-2 border-0 outline-none shadow-2xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  {selectedCategory !== "All" && (
                    <button
                      onClick={() => setSelectedCategory("All")}
                      className="w-8 h-8 rounded-full bg-slate-200/80 flex items-center justify-center text-slate-800 hover:bg-slate-300 transition cursor-pointer"
                      title="Back to All Categories"
                    >
                      <span className="material-symbols-outlined text-lg">arrow_back</span>
                    </button>
                  )}
                  <h1 className="font-serif font-extrabold text-lg sm:text-xl text-[#047857] tracking-wide">
                    {selectedCategory === "All" ? "All Categories" : selectedCategory}
                  </h1>
                </div>
              </div>

              {/* Filter Chips Bar (Only shown when viewing a specific category) */}
              {selectedCategory !== "All" && (
                <div className="flex items-center space-x-1.5 overflow-x-auto pb-0.5 no-scrollbar text-[10px] pt-1">
                  <button
                    onClick={() => setOnlyClearance(!onlyClearance)}
                    className={`flex-shrink-0 px-3 py-1.5 rounded-full font-bold transition flex items-center space-x-0.5 ${
                      onlyClearance ? 'bg-[#047857] text-white shadow-sm' : 'bg-white text-slate-700 border border-slate-200 hover:border-[#047857]'
                    }`}
                  >
                    <span>🔥 Clearance</span>
                  </button>
                  <button
                    onClick={() => setCatalogSortOption(catalogSortOption === 'price_asc' ? 'default' : 'price_asc')}
                    className={`flex-shrink-0 px-3 py-1.5 rounded-full font-bold transition ${
                      catalogSortOption === 'price_asc' ? 'bg-[#047857] text-white shadow-sm' : 'bg-white text-slate-700 border border-slate-200 hover:border-[#047857]'
                    }`}
                  >
                    <span>Price ↑</span>
                  </button>
                  <button
                    onClick={() => setCatalogSortOption(catalogSortOption === 'price_desc' ? 'default' : 'price_desc')}
                    className={`flex-shrink-0 px-3 py-1.5 rounded-full font-bold transition ${
                      catalogSortOption === 'price_desc' ? 'bg-[#047857] text-white shadow-sm' : 'bg-white text-slate-700 border border-slate-200 hover:border-[#047857]'
                    }`}
                  >
                    <span>Price ↓</span>
                  </button>
                  <button
                    onClick={() => setCatalogSortOption(catalogSortOption === 'discount' ? 'default' : 'discount')}
                    className={`flex-shrink-0 px-3 py-1.5 rounded-full font-bold transition ${
                      catalogSortOption === 'discount' ? 'bg-[#047857] text-white shadow-sm' : 'bg-white text-slate-700 border border-slate-200 hover:border-[#047857]'
                    }`}
                  >
                    <span>Max Discount</span>
                  </button>
                  <button
                    onClick={() => setSelectedCategory("All")}
                    className="flex-shrink-0 px-3 py-1.5 rounded-full font-bold bg-slate-200 text-slate-800 hover:bg-slate-300 transition"
                  >
                    ✕ View All Categories
                  </button>
                </div>
              )}
            </header>

            {/* Main Content Body */}
            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-3 pb-32 bg-[#ECFDF5]">
              {selectedCategory === "All" && !searchQuery ? (
                <div className="grid grid-cols-3 gap-3 pb-6">
                  {[
                    { title: "Chakki Atta" },
                    { title: "Indian Spices" },
                    { title: "Cold-Pressed Oils" },
                    { title: "Multi-Grains" },
                    { title: "Breakfast Essentials" },
                    { title: "Pooja Items" },
                    { title: "Chutneys & Pickles" },
                    { title: "Organic Honey" },
                    { title: "Ready to Cook" },
                    { title: "Dry Fruits" },
                    { title: "Baking Ingredients" },
                    { title: "Herbs & Teas" },
                    { title: "Salt & Sugar" },
                    { title: "Dairy & Ghee" }
                  ].map((cat, idx) => (
                    <div
                      key={idx}
                      onClick={() => setSelectedCategory(cat.title)}
                      className="bg-white rounded-2xl shadow-sm border-0 p-3 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-300 hover:shadow-md hover:scale-[1.02] group"
                    >
                      <div className="w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center mb-2 overflow-hidden rounded-2xl bg-[#E6F8EE] p-1">
                        {getCategorySvgIcon(cat.title)}
                      </div>
                      <h3 className="font-serif font-bold text-[11px] sm:text-xs text-[#0F172A] leading-tight group-hover:text-[#047857] transition-colors">
                        {cat.title}
                      </h3>
                    </div>
                  ))}
                </div>
              ) : (
                /* Category Items View / Search Results View */
                <div>
                  {filteredCatalogProducts.length === 0 ? (
                    <div className="bg-white p-8 rounded-2xl text-center space-y-3 shadow-sm border-0">
                      <span className="material-symbols-outlined text-3xl text-emerald-600">inventory_2</span>
                      <h3 className="font-bold text-xs text-slate-900">No items found</h3>
                      <p className="text-[10px] text-slate-500">
                        {searchQuery ? `No products match "${searchQuery}" in category "${selectedCategory}".` : `No products found in category "${selectedCategory}".`}
                      </p>
                      <button
                        onClick={() => { setSelectedCategory("All"); setSearchQuery(""); setOnlyClearance(false); setCatalogSortOption("default"); }}
                        className="bg-[#047857] text-white font-bold px-4 py-2 rounded-xl text-xs transition cursor-pointer hover:bg-[#065f46] shadow-sm"
                      >
                        Reset Filters & View All Categories
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5 sm:gap-3 pb-6">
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
                          isDarkMode={false}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Floating Bag Bar if cart has items */}
            {cartItemCount > 0 && (
              <div className="fixed bottom-16 inset-x-3 z-30 flex justify-center md:hidden">
                <div className="bg-white text-slate-900 border border-emerald-100 shadow-xl rounded-2xl p-3 flex items-center justify-between w-full max-w-md">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#047857] flex items-center justify-center font-bold">
                      <span className="material-symbols-outlined text-lg">shopping_bag</span>
                    </div>
                    <div>
                      <h4 className="font-bold text-xs text-slate-900 leading-tight">Bag Bar</h4>
                      <p className="text-[10px] text-slate-500 font-medium">{cartItemCount} {cartItemCount === 1 ? 'item' : 'items'} • ₹{cartSubtotal}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setCurrentTab('cart')}
                    className="bg-[#047857] hover:bg-[#065f46] text-white font-bold px-4 py-2 rounded-xl text-xs transition cursor-pointer shadow-sm flex items-center space-x-1"
                  >
                    <span>View Bag</span>
                    <span className="material-symbols-outlined text-xs">arrow_forward</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* BAG / CART TAB - Deep Emerald & Soft Mint Light Mode */}
        {currentTab === 'cart' && (
          <div className="space-y-4 max-w-2xl mx-auto pb-32">
            <div className="flex items-center justify-between pb-2 pt-1">
              <div className="flex items-center space-x-2">
                <h1 className="font-serif font-extrabold text-lg sm:text-xl text-[#047857] tracking-wide">
                  My Bag <span className="text-slate-600 font-semibold text-xs sm:text-sm font-sans">({cartItemCount} {cartItemCount === 1 ? 'Item' : 'Items'})</span>
                </h1>
              </div>
              {cartItemCount > 0 && (
                <button onClick={clearCart} className="text-xs text-rose-600 font-bold hover:underline cursor-pointer">
                  Clear All
                </button>
              )}
            </div>

            {cartItemsList.length === 0 ? (
              <div className="bg-white p-10 rounded-3xl text-center space-y-4 shadow-sm border-0">
                <div className="bg-[#ECFDF5] text-[#047857] w-16 h-16 rounded-full flex items-center justify-center mx-auto shadow-2xs">
                  <span className="material-symbols-outlined text-3xl">shopping_bag</span>
                </div>
                <h3 className="font-bold text-lg text-slate-900">Your Pickup Bag is Empty</h3>
                <p className="text-sm text-slate-500 max-w-sm mx-auto">
                  Add daily flour, spices, or groceries to prepare for express store counter pickup.
                </p>
                <button
                  onClick={() => setCurrentTab('catalog')}
                  className="text-white font-bold rounded-full px-6 py-2.5 text-xs uppercase tracking-wider transition shadow-md hover:bg-[#065f46] cursor-pointer inline-flex items-center space-x-2 bg-[#047857]"
                >
                  <span>Browse Store Catalog</span>
                  <span className="material-symbols-outlined text-sm">arrow_forward</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Cart Item Cards (Borderless White Cards #FFFFFF on #ECFDF5) */}
                <div className="space-y-3">
                  {cartItemsList.map(({ product, qty, total }) => (
                    <div key={product.id} className="bg-white rounded-2xl shadow-sm border-0 p-3 sm:p-4 relative flex items-center justify-between space-x-3">
                      {/* Top-right remove button */}
                      <button
                        onClick={() => removeFromCart(product)}
                        className="absolute top-2.5 right-3 text-slate-400 hover:text-rose-600 text-xs font-bold cursor-pointer"
                        title="Remove Item"
                      >
                        ✕
                      </button>

                      <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-[#ECFDF5] overflow-hidden flex-shrink-0 p-1 flex items-center justify-center">
                        <ProductImage src={resolveProductImageUrl(product)} alt={product.name} itemId={product.id} className="w-full h-full object-contain" />
                      </div>

                      <div className="flex-1 min-w-0 pr-4">
                        <h4 className="font-serif font-bold text-xs sm:text-sm text-slate-900 truncate leading-tight">{product.name}</h4>
                        <p className="text-[10px] sm:text-xs text-slate-500 font-medium mt-0.5">Freshly Milled • {product.unit || "5kg"}</p>
                        <div className="text-xs sm:text-sm font-black text-slate-900 font-mono-num mt-1">₹{product.storePrice || product.price || 190}</div>

                        {/* Solid emerald pill quantity stepper */}
                        <div className="flex items-center justify-between bg-[#047857] text-white rounded-lg px-2.5 py-1 space-x-2 shadow-xs w-24 mt-2">
                          <button onClick={() => removeFromCart(product)} className="font-black text-xs cursor-pointer hover:opacity-80">-</button>
                          <span className="font-black text-xs font-mono-num">{qty}</span>
                          <button onClick={() => addToCart(product)} className="font-black text-xs cursor-pointer hover:opacity-80">+</button>
                        </div>
                      </div>

                      {/* Right side line total */}
                      <div className="text-right shrink-0">
                        <span className="text-[10px] text-slate-400 block font-bold">Total</span>
                        <span className="text-xs sm:text-sm font-black text-[#047857] font-mono-num">₹{total}</span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Best Offers For You Section */}
                <div className="space-y-2">
                  <h3 className="text-xs sm:text-sm font-serif font-extrabold uppercase tracking-wider text-slate-900">
                    Best Offers For You
                  </h3>
                  <div className="bg-white rounded-2xl shadow-sm border border-emerald-200 p-4 flex items-center justify-between space-x-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center space-x-2">
                        <span className="bg-[#FEF3C7] text-[#B45309] border border-[#F59E0B] text-xs font-mono font-black px-2.5 py-0.5 rounded-lg tracking-wider">
                          🏷️ {appliedCouponCode || (coupons[0] ? coupons[0].code : "SHAKTI50")}
                        </span>
                        <span className="text-[#047857] font-black text-xs">
                          {appliedCouponCode ? "Applied ✓" : (coupons[0] ? (coupons[0].discountType === "FLAT" ? `₹${coupons[0].discountValue} OFF` : `${coupons[0].discountValue}% OFF`) : "FLAT OFF")}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-800 truncate">
                        {appliedCouponCode ? `Coupon ${appliedCouponCode} Active` : (coupons[0] ? (coupons[0].applicableItemsLabel || "Valid on All Store Items") : "Special Store Coupon")}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const targetCode = appliedCouponCode || (coupons[0] ? coupons[0].code : "SHAKTI50");
                        setCouponInput(targetCode);
                        setAppliedCouponCode(targetCode);
                        setCouponSuccess(`Coupon ${targetCode} applied!`);
                        setCouponError("");
                      }}
                      className="bg-[#047857] hover:bg-[#065f46] text-white font-extrabold text-xs px-4 py-2 rounded-xl shadow-xs transition cursor-pointer shrink-0"
                    >
                        setCouponSuccess(`Coupon ${targetCode} applied!`);
                        setCouponError("");
                      }}
                      className="bg-[#047857] hover:bg-[#065f46] text-[#FBBF24] font-extrabold text-xs px-5 py-2 rounded-full shadow-xs transition cursor-pointer shrink-0"
                    >
                      Apply
                    </button>
                  </div>
                  {couponError && <p className="text-xs text-rose-600 font-bold">{couponError}</p>}
                  {couponSuccess && <p className="text-xs text-[#047857] font-bold">{couponSuccess}</p>}
                </div>

                {/* Manual Coupon Input + Apply + Remove Controls */}
                <div className="bg-white rounded-2xl shadow-sm border-0 p-4 space-y-3">
                  <h3 className="text-xs sm:text-sm font-serif font-extrabold uppercase tracking-wider text-slate-900">
                    Apply Store Coupon Code
                  </h3>
                  <div className="flex space-x-2">
                    <input
                      type="text"
                      placeholder="Enter coupon code (e.g. ATTA10)"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      className="flex-1 bg-[#ECFDF5] px-3.5 py-2 rounded-xl text-xs font-bold uppercase focus:outline-none focus:ring-2 focus:ring-[#047857] text-slate-900 placeholder-slate-400 border-0 outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      className="bg-[#047857] hover:bg-[#065f46] text-white font-extrabold px-5 py-2 rounded-xl text-xs shadow-xs transition cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                  {couponError && <p className="text-xs text-rose-600 font-bold">{couponError}</p>}
                  {couponSuccess && <p className="text-xs text-[#047857] font-bold">{couponSuccess}</p>}
                  {appliedCouponCode && (
                    <div className="flex items-center justify-between bg-[#ECFDF5] px-3.5 py-2 rounded-xl text-xs text-[#047857] font-extrabold border-0">
                      <span>Applied: {appliedCouponCode}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedCouponCode("");
                          setCouponSuccess("");
                          setCouponError("");
                          setCouponInput("");
                          showToast("Coupon removed");
                        }}
                        className="text-rose-600 hover:underline cursor-pointer font-black"
                      >
                        Remove ✕
                      </button>
                    </div>
                  )}
                </div>

                {/* Time Selection Slider / Slot Selector */}
                <div className="bg-white rounded-2xl shadow-sm border-0 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs sm:text-sm font-serif font-extrabold uppercase tracking-wider text-slate-900 flex items-center space-x-1.5">
                      <span className="material-symbols-outlined text-[#047857] text-base">schedule</span>
                      <span>Select Express Pickup Time</span>
                    </h3>
                    <span className="text-xs font-bold text-[#047857] bg-[#ECFDF5] px-2.5 py-1 rounded-full font-mono-num">
                      {selectedSlot || 'In 30 Mins'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full">
                    {[
                      { id: "In 30 Mins", label: "30 Mins", sub: "Express Pickup" },
                      { id: "In 1 Hour", label: "1 Hour", sub: "Standard Pickup" },
                      { id: "Today 4:00 PM - 6:00 PM", label: "4:00 PM - 6:00 PM", sub: "Evening Slot" },
                      { id: "Today 6:00 PM - 8:00 PM", label: "6:00 PM - 8:00 PM", sub: "Night Slot" }
                    ].map((slot) => {
                      const isSelected = selectedSlot === slot.id || selectedSlot.includes(slot.label);
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => setSelectedSlot(slot.id)}
                          className={`p-2.5 rounded-xl border-0 flex flex-col items-center justify-center text-center transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-[#047857] text-white shadow-md font-black scale-[1.02]'
                              : 'bg-[#ECFDF5] text-slate-700 hover:bg-slate-100 font-bold'
                          }`}
                        >
                          <span className="text-xs sm:text-sm font-black leading-tight block">
                            {slot.label}
                          </span>
                          <span className={`text-[9px] uppercase tracking-wider block mt-0.5 ${isSelected ? 'text-emerald-100' : 'text-slate-500'}`}>
                            {slot.sub}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Bill Details Card (Soft Cream-Ivory #FBF8F3) */}
                <div className="bg-[#FBF8F3] rounded-3xl p-5 shadow-sm border-0 space-y-3">
                  <h3 className="font-serif font-extrabold text-sm sm:text-base text-[#B45309]">
                    Bill Details
                  </h3>
                  <div className="space-y-2 text-xs text-slate-600 font-medium">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span className="font-mono-num font-bold text-slate-900">₹{cartSubtotal}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Delivery Fee</span>
                      <span className="font-mono-num font-bold text-slate-900">₹{cartSubtotal > 500 ? 0 : 30}</span>
                    </div>
                    {discountAmount > 0 && (
                      <div className="flex justify-between text-[#047857] font-bold">
                        <span>Coupon Discount</span>
                        <span className="font-mono-num">-₹{discountAmount}</span>
                      </div>
                    )}
                    <div className="w-full h-px bg-slate-200 my-1"></div>
                    <div className="flex justify-between font-black text-sm sm:text-base text-slate-900">
                      <span>Grand Total</span>
                      <span className="font-mono-num text-[#047857]">₹{finalTotal}</span>
                    </div>
                    {discountAmount > 0 && (
                      <p className="text-[11px] font-extrabold text-[#047857] pt-1">
                        You saved ₹{discountAmount} on this order!
                      </p>
                    )}
                  </div>
                </div>

                {/* Checkout Bar Strip */}
                <div className="bg-white rounded-2xl p-4 shadow-md border-0 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Checkout Bar</span>
                    <span className="text-sm sm:text-base font-black text-slate-900 font-mono-num">Grand Total ₹{finalTotal}</span>
                  </div>
                  <button
                    onClick={handleCheckout}
                    disabled={!storeOpen}
                    className="bg-[#047857] hover:bg-[#065f46] text-[#FBBF24] font-extrabold text-xs sm:text-sm px-6 py-3 rounded-full transition shadow-md cursor-pointer disabled:bg-slate-300 disabled:text-slate-500"
                  >
                    Proceed to Checkout
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ORDERS TAB - Deep Emerald & Soft Mint Light Mode */}
        {currentTab === 'orders' && (
          <div className="space-y-4 max-w-3xl mx-auto pb-24">
            {/* Clean Header without banner block, search bar, location indicator, or notification button */}
            <div className="flex items-center justify-between pb-2 pt-1">
              <div className="flex items-center space-x-2">
                <h1 className="font-serif font-extrabold text-lg sm:text-xl text-[#047857] tracking-wide">
                  All My Orders <span className="text-slate-600 font-semibold text-xs sm:text-sm font-sans">({userOrders.length})</span>
                </h1>
              </div>
              <span className="text-xs font-semibold text-[#B45309]">Tap Order ID to View Pass</span>
            </div>

            {!user ? (
              <div className="bg-white p-8 rounded-3xl text-center space-y-3 shadow-sm border-0">
                <span className="material-symbols-outlined text-4xl text-[#047857]">lock</span>
                <h3 className="font-bold text-sm text-slate-900">Login to View Orders</h3>
                <p className="text-xs text-slate-500 font-medium">Sign in to see active pickup passes, order progress, and history.</p>
                <button
                  onClick={() => openAuthModal()}
                  className="text-white font-bold px-6 py-2.5 rounded-xl text-xs shadow-md transition cursor-pointer bg-[#047857] hover:bg-[#065f46]"
                >
                  Login / Sign Up
                </button>
              </div>
            ) : filteredUserOrders.length === 0 ? (
              <div className="bg-white p-8 rounded-3xl text-center space-y-3 shadow-sm border-0">
                <span className="material-symbols-outlined text-4xl text-[#047857]">receipt_long</span>
                <h3 className="font-bold text-sm text-slate-900">No Orders Found</h3>
                <p className="text-xs text-slate-500">Your pickup orders will appear here with single-use QR passes.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredUserOrders.map((order, index) => {
                  const idStr = order.orderId || order.id || `ORD-${index}`;
                  const isExpanded = expandedOrderId === idStr;
                  const itemsList = getOrderItemsList(order);
                  const totalItemsCount = getOrderTotalItemsCount(order, itemsList);
                  const formattedDate = formatOrderDateTime(order);
                  const statusUpper = String(order.status || 'Order Placed').toUpperCase();
                  const isDelivered = statusUpper === 'DELIVERED' || statusUpper === 'COMPLETED';
                  const isOutForDelivery = statusUpper.includes('OUT FOR DELIVERY') || statusUpper.includes('DISPATCHED');
                  const isPlaced = statusUpper.includes('PLACED') || statusUpper.includes('PENDING') || statusUpper.includes('CONFIRMED');

                  return (
                    <div key={idStr} className="bg-white rounded-2xl shadow-sm border-0 overflow-hidden transition-all duration-300 p-4 space-y-3">
                      {/* Top Row: Order ID + Status Badge */}
                      <div className="flex items-center justify-between">
                        <span className="text-xs sm:text-sm font-mono-num font-black text-slate-900">
                          Order ID: #{idStr}
                        </span>
                        <span className={`px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                          isDelivered
                            ? 'bg-[#047857] text-white shadow-2xs'
                            : isOutForDelivery
                            ? 'bg-[#D97706] text-white shadow-2xs'
                            : order.status === 'Cancelled'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-[#FEF08A] text-[#854D0E] shadow-2xs'
                        }`}>
                          {order.status || 'Order Placed'}
                        </span>
                      </div>

                      {/* Second Row: Date & Total */}
                      <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                        <span>Date: {formattedDate || 'Today'}</span>
                        <span className="font-mono-num text-slate-700 font-bold">₹{order.totalAmount || order.finalTotal || 0}</span>
                      </div>

                      {/* Items Summary Section */}
                      <div className="bg-[#ECFDF5] p-3 rounded-xl space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                          <span className="truncate pr-2">{itemsList.map(i => i.name).join(', ') || `${totalItemsCount} Items`}</span>
                          <span className="font-mono-num text-[#047857] shrink-0">({totalItemsCount} {totalItemsCount === 1 ? 'Item' : 'Items'})</span>
                        </div>
                      </div>

                      {/* Optional Delivery Partner Strip */}
                      {(order.deliveryPartner || order.riderName || isOutForDelivery) && (
                        <div className="bg-[#ECFDF5] p-2.5 rounded-xl flex items-center justify-between text-xs">
                          <div className="flex items-center space-x-2">
                            <span className="material-symbols-outlined text-sm text-[#047857]">delivery_dining</span>
                            <span className="font-bold text-slate-800">Rider: {order.deliveryPartner || order.riderName || "Rajesh Kumar (Express Partner)"}</span>
                          </div>
                          <button
                            onClick={() => window.open('tel:+919999999999', '_blank')}
                            className="w-8 h-8 rounded-full bg-[#047857] text-white flex items-center justify-center hover:bg-[#065f46] transition cursor-pointer shadow-xs"
                            title="Call Rider"
                          >
                            <span className="material-symbols-outlined text-sm">call</span>
                          </button>
                        </div>
                      )}

                      {/* Hairline Divider */}
                      <div className="w-full h-px bg-slate-100 my-1"></div>

                      {/* Expandable Order Detail View */}
                      {isExpanded && (
                        <div className="space-y-3 pt-1 animate-fadeIn">
                          {!isDelivered ? (
                            <div className="bg-[#ECFDF5] p-4 rounded-xl text-center space-y-2 border-0 shadow-2xs">
                              <p className="text-[10px] font-extrabold text-[#047857] uppercase tracking-wider">
                                Single-Use Pickup Pass
                              </p>
                              <div className="flex justify-center py-1">
                                <div className="bg-white p-2 rounded-lg inline-block shadow-sm">
                                  <QRCodeDisplay value={`${window.location.protocol}//${window.location.host}/?verifyId=${idStr}`} size={120} />
                                </div>
                              </div>
                              <p className="text-[10px] text-slate-600">
                                Show this QR code at store counter for instant verification
                              </p>
                            </div>
                          ) : (
                            <div className="bg-emerald-50 p-2.5 rounded-xl text-center shadow-2xs">
                              <p className="text-xs font-bold text-[#047857]">
                                ✓ Order Delivered • Pickup Pass Deactivated 🔒
                              </p>
                            </div>
                          )}

                          {/* Bill summary */}
                          <div className="bg-slate-50 p-3 rounded-xl space-y-1 text-xs text-slate-600">
                            <div className="flex justify-between font-bold text-slate-900">
                              <span>Total Amount</span>
                              <span className="font-mono-num text-[#047857]">₹{order.totalAmount || order.finalTotal || 0}</span>
                            </div>
                            <p className="text-[10px] text-slate-500">Pickup Slot: ⚡ {order.pickupSlot || 'In 30 Mins'} • {order.storeLocation || shopLocation}</p>
                          </div>
                        </div>
                      )}

                      {/* Bottom Action Row */}
                      <div className="flex items-center justify-between pt-1 text-xs font-extrabold">
                        <button
                          onClick={() => setExpandedOrderId(isExpanded ? "" : idStr)}
                          className="text-[#D97706] hover:underline cursor-pointer"
                        >
                          {isExpanded ? 'Hide Details' : 'View Details'}
                        </button>

                        <button
                          onClick={() => showToast("Contact Store Support at +91 99999 99999")}
                          className="text-[#D97706] hover:underline cursor-pointer"
                        >
                          Need Help?
                        </button>

                        {isDelivered ? (
                          <button
                            onClick={() => handleReorder(order)}
                            className="bg-[#047857] hover:bg-[#065f46] text-white px-4 py-2 rounded-xl text-xs font-extrabold transition shadow-xs cursor-pointer"
                          >
                            Reorder
                          </button>
                        ) : isOutForDelivery ? (
                          <button
                            onClick={() => showToast("Tracking live order progress...")}
                            className="text-[#D97706] hover:underline cursor-pointer"
                          >
                            Track Order
                          </button>
                        ) : (
                          <button
                            onClick={() => setCancellingOrder(order)}
                            className="text-[#DC2626] hover:underline cursor-pointer"
                          >
                            Cancel Order
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* MY ADDRESSES TAB */}
        {currentTab === 'addresses' && (
          <div className="space-y-4 max-w-2xl mx-auto pb-28 animate-fadeIn">
            <div className="flex items-center justify-between pb-2 pt-1">
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setCurrentTab('home')}
                  className="w-8 h-8 rounded-full bg-emerald-50 text-[#047857] flex items-center justify-center hover:bg-emerald-100 transition cursor-pointer"
                  title="Back to Home"
                >
                  <span className="material-symbols-outlined text-lg">arrow_back</span>
                </button>
                <h2 className="text-xl sm:text-2xl font-serif font-extrabold text-[#047857] tracking-wide">
                  All My Addresses <span className="text-xs font-semibold text-slate-500">({addressesList.length})</span>
                </h2>
              </div>
            </div>

            <button
              onClick={() => setProfileModalOpen(true)}
              className="w-full bg-[#047857] hover:bg-[#065f46] text-white font-extrabold text-xs sm:text-sm py-3 px-4 rounded-2xl shadow-sm cursor-pointer flex items-center justify-center space-x-2 border-0 outline-none transition"
            >
              <span className="material-symbols-outlined text-base">add</span>
              <span>+ Add New Address</span>
            </button>

            {addressesList.length === 0 ? (
              <div className="bg-white p-8 rounded-3xl text-center space-y-3 shadow-sm border-0">
                <span className="material-symbols-outlined text-4xl text-[#047857]">location_off</span>
                <h3 className="font-bold text-sm text-slate-900">No Saved Addresses</h3>
                <p className="text-xs text-slate-500">Add an address for quick store pickup or delivery reference.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {addressesList.map((addr) => (
                  <div key={addr.id} className="bg-white rounded-2xl shadow-sm border-0 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      {addr.isDefault ? (
                        <span className="bg-[#047857] text-white text-[9px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                          DEFAULT
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-slate-700">{addr.title}</span>
                      )}
                      <span className="material-symbols-outlined text-slate-400 text-lg">
                        {addr.type === 'storefront' ? 'storefront' : addr.type === 'warehouse' ? 'warehouse' : 'home'}
                      </span>
                    </div>
                    <div>
                      <h4 className="font-serif font-bold text-sm text-slate-900">{addr.title}</h4>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{addr.address}</p>
                      <p className="text-xs text-slate-500 font-medium mt-1">Phone: +91 {addr.phone}</p>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs font-bold">
                      {!addr.isDefault && (
                        <button
                          onClick={() => handleSetDefaultAddress(addr.id)}
                          className="text-[#047857] hover:underline cursor-pointer"
                        >
                          Set as Default
                        </button>
                      )}
                      <div className="flex items-center space-x-3 ml-auto">
                        <button onClick={() => setProfileModalOpen(true)} className="text-[#B45309] hover:underline cursor-pointer">
                          Edit Address
                        </button>
                        <button
                          onClick={() => handleDeleteAddress(addr.id)}
                          className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          Delete Address
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ABOUT US TAB */}
        {currentTab === 'about' && (
          <div className="space-y-4 max-w-2xl mx-auto pb-28 animate-fadeIn text-slate-900">
            <div className="flex items-center justify-between pb-2 pt-1">
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setCurrentTab('home')}
                  className="w-8 h-8 rounded-full bg-emerald-50 text-[#047857] flex items-center justify-center hover:bg-emerald-100 transition cursor-pointer"
                  title="Back to Home"
                >
                  <span className="material-symbols-outlined text-lg">arrow_back</span>
                </button>
                <h2 className="text-xl sm:text-2xl font-serif font-extrabold text-[#047857] tracking-wide">
                  All About Us
                </h2>
              </div>
            </div>

            <div className="bg-white rounded-3xl shadow-sm border-0 overflow-hidden space-y-3">
              <div className="aspect-video w-full overflow-hidden bg-slate-100">
                <img
                  src="https://images.unsplash.com/photo-1542838132-92c53300491e?w=800"
                  alt="Storefront"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-4 sm:p-5 space-y-1.5">
                <h3 className="font-serif font-extrabold text-base sm:text-lg text-slate-900">
                  Our Story: From Farm to Your Kitchen
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium">
                  Serving the Fazilnagar community with purity, traditional stone-ground milling, and farm-fresh spices since 2012.
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border-0 p-4 flex items-start space-x-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#047857] flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-xl">eco</span>
              </div>
              <div>
                <h4 className="font-bold text-xs sm:text-sm text-slate-900">Our Promise</h4>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  100% Stone-Ground Atta & Pure Spices. No additives, preservatives, or adulteration.
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border-0 p-4 flex items-start space-x-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-[#B45309] flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-xl">location_on</span>
              </div>
              <div>
                <h4 className="font-bold text-xs sm:text-sm text-slate-900">Our Roots</h4>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  Sourced directly from local farmers in Uttar Pradesh to ensure quality and support regional agriculture.
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border-0 p-4 flex items-start space-x-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-xl">settings</span>
              </div>
              <div>
                <h4 className="font-bold text-xs sm:text-sm text-slate-900">Our Process</h4>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  Slow-grinding on traditional 'Chakki' preserves nutritional value, aroma, and authentic flavor.
                </p>
              </div>
            </div>

            <div className="bg-white rounded-3xl shadow-sm border-0 overflow-hidden space-y-3 p-4 sm:p-5">
              <h3 className="font-serif font-bold text-sm sm:text-base text-slate-900 text-center">
                Meet the Team Behind Shiv Shakti
              </h3>
              <div className="aspect-video w-full rounded-2xl overflow-hidden bg-slate-100">
                <img
                  src="https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=800"
                  alt="Team"
                  className="w-full h-full object-cover"
                />
              </div>
              <p className="text-xs text-slate-500 text-center font-medium">
                Dedicated millers, spice masters, and support staff working daily to deliver uncompromised quality.
              </p>
            </div>

            <div className="bg-white rounded-3xl shadow-sm border-0 p-4 sm:p-5 space-y-3">
              <h3 className="font-serif font-bold text-sm sm:text-base text-slate-900">Contact Us</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="bg-[#ECFDF5]/60 p-3 rounded-2xl space-y-1">
                  <span className="font-bold text-[#047857]">Visit Us</span>
                  <p className="text-slate-600 leading-tight">Main Market, Sector 18, Fazilnagar, Kushinagar, UP - 274401</p>
                </div>
                <div className="bg-[#ECFDF5]/60 p-3 rounded-2xl space-y-1">
                  <span className="font-bold text-[#047857]">Call Us</span>
                  <p className="text-slate-600 leading-tight font-mono-num">+91 7986543210</p>
                </div>
                <div className="bg-[#ECFDF5]/60 p-3 rounded-2xl space-y-1">
                  <span className="font-bold text-[#047857]">Email Us</span>
                  <p className="text-slate-600 leading-tight">support@shivshakti.com</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* HELP & SUPPORT TAB */}
        {currentTab === 'support' && (
          <div className="space-y-4 max-w-2xl mx-auto pb-28 animate-fadeIn text-slate-900">
            <div className="flex items-center justify-between pb-2 pt-1">
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setCurrentTab('home')}
                  className="w-8 h-8 rounded-full bg-emerald-50 text-[#047857] flex items-center justify-center hover:bg-emerald-100 transition cursor-pointer"
                  title="Back to Home"
                >
                  <span className="material-symbols-outlined text-lg">arrow_back</span>
                </button>
                <h2 className="text-xl sm:text-2xl font-serif font-extrabold text-[#047857] tracking-wide">
                  Help & Support
                </h2>
              </div>
            </div>

            <div className="bg-white rounded-3xl shadow-sm border-0 p-5 space-y-1">
              <h3 className="font-serif font-extrabold text-base sm:text-lg text-slate-900">
                How Can We Help You, {profileName || user?.displayName || "Valued Customer"}?
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                Find quick answers below or drop us an email for store pickup assistance.
              </p>
            </div>

            <div className="bg-white rounded-3xl shadow-sm border-0 p-5 space-y-3">
              <h4 className="font-serif font-bold text-sm text-slate-900">Browse FAQs</h4>
              <div className="space-y-2 text-xs font-semibold">
                <div onClick={() => showToast("Orders: You can view active QR pickup passes in 'Orders'.")} className="p-3 rounded-xl bg-slate-50 hover:bg-[#ECFDF5] flex items-center justify-between cursor-pointer transition">
                  <span className="text-slate-800">Orders & Pickup Passes</span>
                  <span className="material-symbols-outlined text-sm text-[#047857]">chevron_right</span>
                </div>
                <div onClick={() => showToast("Delivery: We offer 30-min Express Counter Pickup at Fazilnagar market.")} className="p-3 rounded-xl bg-slate-50 hover:bg-[#ECFDF5] flex items-center justify-between cursor-pointer transition">
                  <span className="text-slate-800">Store Pickup & Timing</span>
                  <span className="material-symbols-outlined text-sm text-[#047857]">chevron_right</span>
                </div>
                <div onClick={() => showToast("Payments: Counter Cash, UPI & Credit/Debit cards accepted.")} className="p-3 rounded-xl bg-slate-50 hover:bg-[#ECFDF5] flex items-center justify-between cursor-pointer transition">
                  <span className="text-slate-800">Payments & Counter UPI</span>
                  <span className="material-symbols-outlined text-sm text-[#047857]">chevron_right</span>
                </div>
                <div onClick={() => showToast("Account: Update name, phone, and address anytime via profile menu.")} className="p-3 rounded-xl bg-slate-50 hover:bg-[#ECFDF5] flex items-center justify-between cursor-pointer transition">
                  <span className="text-slate-800">Account & Profile Settings</span>
                  <span className="material-symbols-outlined text-sm text-[#047857]">chevron_right</span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-3xl shadow-sm border-0 p-5 space-y-3 text-center sm:text-left flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-[#047857] flex items-center justify-center mx-auto sm:mx-0">
                  <span className="material-symbols-outlined text-xl">mail</span>
                </div>
                <h4 className="font-serif font-bold text-sm text-slate-900">Email Support</h4>
                <p className="text-xs text-slate-500 font-medium">support@shivshakti.com</p>
                <p className="text-[11px] text-slate-400">We respond to all inquiries within 24 hours.</p>
              </div>
              <a
                href="mailto:support@shivshakti.com"
                className="bg-[#047857] hover:bg-[#065f46] text-white font-extrabold text-xs px-6 py-3 rounded-full shadow-sm transition cursor-pointer shrink-0 border-0 outline-none inline-block text-center"
              >
                Send Email
              </a>
            </div>
          </div>
        )}
        {currentTab === 'wishlist' && (
          <div className="w-full max-w-4xl mx-auto space-y-6 py-2 sm:py-4 animate-fadeIn">
            {/* Clean Page Header */}
            <div className="bg-[#ECFDF5] rounded-3xl p-6 sm:p-8 border-0 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <button
                  onClick={() => setCurrentTab('home')}
                  className="text-xs font-extrabold text-[#047857] hover:underline flex items-center space-x-1 cursor-pointer border-0 outline-none bg-transparent"
                >
                  <span className="material-symbols-outlined text-sm">arrow_back</span>
                  <span>Return to Store</span>
                </button>
                <div className="flex items-center space-x-3 pt-1">
                  <div className="w-10 h-10 rounded-2xl bg-[#047857] text-white flex items-center justify-center shadow-sm shrink-0">
                    <span className="material-symbols-outlined text-xl">favorite</span>
                  </div>
                  <div>
                    <h1 className="text-xl sm:text-2xl font-serif font-black text-[#0F172A]">
                      Saved Wishlist ({wishlist.size})
                    </h1>
                    <p className="text-xs sm:text-sm text-[#334155] font-medium">
                      Your favorite items saved for fast store pickup
                    </p>
                  </div>
                </div>
              </div>

              {wishlist.size > 0 && (
                <button
                  onClick={() => setCurrentTab('catalog')}
                  className="self-start sm:self-center bg-[#047857] hover:bg-[#065f46] text-white font-extrabold text-xs px-5 py-2.5 rounded-2xl transition shadow-xs cursor-pointer flex items-center space-x-1.5 border-0 outline-none"
                >
                  <span>Explore Categories</span>
                  <span className="material-symbols-outlined text-sm">arrow_forward</span>
                </button>
              )}
            </div>

            {/* Wishlist Grid / Empty State */}
            {wishlist.size === 0 ? (
              <div className="bg-white rounded-3xl p-8 sm:p-12 border-0 shadow-sm text-center space-y-4 max-w-md mx-auto">
                <div className="w-16 h-16 rounded-full bg-[#ECFDF5] text-[#047857] flex items-center justify-center mx-auto shadow-xs">
                  <span className="material-symbols-outlined text-3xl">favorite_border</span>
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-lg font-bold text-[#0F172A]">Your Wishlist is Empty</h2>
                  <p className="text-xs text-[#64748B] max-w-xs mx-auto leading-relaxed font-medium">
                    Tap the heart icon on any product card to save it here.
                  </p>
                </div>
                <div className="pt-2">
                  <button
                    onClick={() => setCurrentTab('catalog')}
                    className="bg-[#047857] hover:bg-[#065f46] text-white font-extrabold text-xs px-6 py-3 rounded-2xl transition shadow-md cursor-pointer inline-flex items-center space-x-2 border-0 outline-none"
                  >
                    <span>Browse Categories</span>
                    <span className="material-symbols-outlined text-sm">arrow_forward</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {Array.from(wishlist).map(pid => {
                  const product = products.find(p => (p.id === pid || p.productId === pid || p.name === pid));
                  if (!product) return null;
                  const isClearance = product.isClearance || product.percentOff > 0 || (product.mrp && product.storePrice && product.mrp > product.storePrice);
                  const effPrice = isClearance && product.mrp && product.percentOff ? Math.round(product.mrp * (1 - product.percentOff / 100)) : (product.storePrice || product.price || 0);
                  const displayPrice = product.storePrice || product.price || effPrice;

                  return (
                    <div
                      key={pid}
                      className="bg-white rounded-2xl p-4 border-0 shadow-sm hover:shadow-md transition duration-200 flex flex-col justify-between space-y-3 group"
                    >
                      <div className="flex items-start space-x-3">
                        <div className="w-20 h-20 rounded-xl bg-slate-50 overflow-hidden flex-shrink-0 p-1 flex items-center justify-center">
                          <ProductImage
                            src={resolveProductImageUrl(product)}
                            alt={product.name}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="flex-1 min-w-0 space-y-1">
                          <span className="text-[10px] font-extrabold text-[#047857] uppercase tracking-wider block truncate">
                            {product.category || product.categoryLabel || "Grocery"}
                          </span>
                          <h3 className="font-bold text-xs text-[#0F172A] line-clamp-2 leading-snug group-hover:text-[#047857] transition-colors" title={product.name}>
                            {product.name}
                          </h3>
                          <p className="text-xs font-medium text-[#64748B]">
                            {product.unit}
                          </p>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between">
                        <div>
                          <span className="text-sm font-black text-[#047857] font-mono-num">
                            ₹{displayPrice}
                          </span>
                          {product.mrp > displayPrice && (
                            <span className="text-xs text-slate-400 line-through font-mono-num ml-1.5">
                              ₹{product.mrp}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => {
                              addToCart(product);
                              showToast(`Added ${product.name} to cart`);
                            }}
                            className="bg-[#047857] hover:bg-[#065f46] text-white font-extrabold text-xs px-3 py-1.5 rounded-xl transition shadow-2xs cursor-pointer flex items-center space-x-1 border-0 outline-none"
                          >
                            <span>+ Add</span>
                          </button>
                          <button
                            onClick={() => toggleWishlist(pid)}
                            className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 transition cursor-pointer border-0 outline-none"
                            title="Remove from Wishlist"
                            aria-label="Remove from Wishlist"
                          >
                            <span className="material-symbols-outlined text-base">delete</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>



      {/* Floating Bag Bar above bottom navigation */}
      {cartItemCount > 0 && currentTab === 'home' && (
        <div className="fixed bottom-14 inset-x-3 z-40 bg-[#ECFDF5] border border-[#047857]/30 shadow-lg rounded-2xl p-3 flex items-center justify-between text-[#047857] md:hidden">
          <div className="flex items-center space-x-2">
            <span className="material-symbols-outlined text-lg">shopping_bag</span>
            <span className="text-xs font-bold text-slate-900">{cartItemCount} {cartItemCount === 1 ? 'Item' : 'Items'} in Bag | <span className="font-mono-num text-[#047857]">₹{cartSubtotal}</span></span>
          </div>
          <button
            onClick={() => setCurrentTab('cart')}
            className="bg-[#047857] hover:bg-[#065f46] text-white text-xs font-extrabold px-4 py-2 rounded-xl transition shadow-xs cursor-pointer"
          >
            View Cart
          </button>
        </div>
      )}

      {/* 4-Item Bottom Navigation Bar (Home, Categories, Orders, Cart) */}
      <nav
        className="fixed bottom-0 inset-x-0 z-40 bg-white text-slate-700 border-t border-slate-100 shadow-2xl h-14 px-4 flex items-center justify-around md:hidden"
        aria-label="Main Navigation"
      >
        <button
          onClick={() => setCurrentTab('home')}
          className={`flex flex-col items-center justify-center space-y-0.5 cursor-pointer ${currentTab === 'home' ? 'text-[#047857] font-extrabold' : 'text-slate-500 hover:text-slate-900'}`}
        >
          <span className="material-symbols-outlined text-xl">home</span>
          <span className="text-[10px]">Home</span>
        </button>

        <button
          onClick={() => { setCurrentTab('catalog'); setSelectedCategory("All"); }}
          className={`flex flex-col items-center justify-center space-y-0.5 cursor-pointer ${currentTab === 'catalog' ? 'text-[#047857] font-extrabold' : 'text-slate-500 hover:text-slate-900'}`}
        >
          <span className="material-symbols-outlined text-xl">grid_view</span>
          <span className="text-[10px]">Categories</span>
        </button>

        <button
          onClick={() => setCurrentTab('orders')}
          className={`flex flex-col items-center justify-center space-y-0.5 cursor-pointer ${currentTab === 'orders' ? 'text-[#047857] font-extrabold' : 'text-slate-500 hover:text-slate-900'}`}
        >
          <span className="material-symbols-outlined text-xl">receipt_long</span>
          <span className="text-[10px]">Orders</span>
        </button>

        <button
          onClick={() => setCurrentTab('cart')}
          className={`flex flex-col items-center justify-center space-y-0.5 cursor-pointer relative ${currentTab === 'cart' ? 'text-[#047857] font-extrabold' : 'text-slate-500 hover:text-slate-900'}`}
        >
          <div className="relative">
            <span className="material-symbols-outlined text-xl">shopping_bag</span>
            {cartItemCount > 0 && (
              <span className="absolute -top-1.5 -right-2 bg-[#047857] text-white text-[8px] font-extrabold font-mono-num w-4 h-4 rounded-full flex items-center justify-center shadow-xs">
                {cartItemCount}
              </span>
            )}
          </div>
          <span className="text-[10px]">Cart</span>
        </button>
      </nav>

      {/* Auth Modal (Passwordless Full Name + Email / Mobile Number + Fixed Google Sign In) */}
      {authModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl space-y-4 border-0 relative max-h-[90vh] overflow-y-auto no-scrollbar text-slate-900">
            <button
              onClick={() => setAuthModalOpen(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-700 text-lg font-bold cursor-pointer"
              aria-label="Close Modal"
            >
              ✕
            </button>
            <div className="text-center space-y-1.5">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#047857] flex items-center justify-center mx-auto text-xl shadow-2xs">
                <span className="material-symbols-outlined text-2xl text-[#047857]">storefront</span>
              </div>
              <h3 className="font-serif font-extrabold text-base text-slate-900">{STORE_NAME} Account</h3>
              <p className="text-xs text-slate-500">{authPromptMessage}</p>
              {authPromptMessage && authPromptMessage.includes("confirm your pickup order") && (
                <div className="bg-amber-50 text-[#B45309] p-2.5 rounded-xl text-xs font-black text-center shadow-2xs animate-pulse mt-2">
                  🔒 {authPromptMessage}
                </div>
              )}
            </div>

            {authError && (
              <p className="text-xs text-rose-600 bg-rose-50 p-2.5 rounded-xl font-bold text-center">
                {authError}
              </p>
            )}

            {/* Google Sign In CTA */}
            <button
              type="button"
              disabled={isGoogleLoading}
              onClick={handleGoogleSignIn}
              className="w-full bg-white hover:bg-slate-50 text-slate-900 font-bold py-3 px-4 rounded-2xl border border-slate-200 text-sm shadow-sm transition flex items-center justify-center space-x-3 cursor-pointer group my-2"
            >
              {isGoogleLoading ? (
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 border-2 border-slate-300 border-t-[#047857] rounded-full animate-spin" />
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

      {/* Notifications Modal (Deep Emerald & Soft Mint Light Mode) */}
      {notificationModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border-0 shadow-2xl rounded-3xl p-6 text-slate-900 w-full max-w-sm relative space-y-4 max-h-[85vh] flex flex-col">
            <button
              onClick={() => setNotificationModalOpen(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-full p-1.5 transition cursor-pointer text-sm font-bold border-0 outline-none"
              aria-label="Close Modal"
            >
              ✕
            </button>
            <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
              <span className="material-symbols-outlined text-[#047857] text-xl">notifications</span>
              <h3 className="font-serif font-extrabold text-lg text-slate-900">Notifications & Alerts</h3>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar space-y-2.5 pr-1">
              {userOrders.length === 0 ? (
                <div className="text-center py-8 space-y-2">
                  <span className="material-symbols-outlined text-3xl text-slate-400">notifications_off</span>
                  <p className="text-xs font-bold text-slate-700">No recent notifications</p>
                  <p className="text-[10px] text-slate-500">Order updates and store pickup alerts will appear here.</p>
                </div>
              ) : (
                userOrders.map((ord, idx) => {
                  const idStr = ord.orderId || ord.id || `ORD-${idx}`;
                  return (
                    <div
                      key={idStr}
                      onClick={() => {
                        setNotificationModalOpen(false);
                        setCurrentTab('orders');
                        setExpandedOrderId(idStr);
                      }}
                      className="bg-[#ECFDF5] p-3 rounded-2xl cursor-pointer hover:bg-emerald-50 transition border-0 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#047857]">Order #{idStr}</span>
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-emerald-200/60 text-emerald-900">
                          {ord.status || 'Order Placed'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-700 font-medium">
                        Your pickup order of ₹{ord.totalAmount || ord.finalTotal || 0} is {String(ord.status || 'processing').toLowerCase()}. Tap to view pickup pass.
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Customer Profile Modal (Deep Emerald & Soft Mint Light Mode) */}
      {profileModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border-0 shadow-2xl rounded-3xl p-6 text-slate-900 w-full max-w-sm relative space-y-4">
            <button
              onClick={() => setProfileModalOpen(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-full p-1.5 transition cursor-pointer text-sm font-bold border-0 outline-none"
              aria-label="Close Modal"
            >
              ✕
            </button>
            <div className="text-center space-y-1">
              <h3 className="font-serif font-extrabold text-lg text-slate-900">Edit Customer Profile</h3>
              <p className="text-xs text-slate-500">Update your store pickup contact details</p>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <label className="text-[#047857] text-xs font-bold tracking-wide mb-1.5 block">Email Address (Non-Editable)</label>
                <input
                  type="email"
                  disabled
                  value={user?.email || ""}
                  className="w-full rounded-xl bg-[#F8FAFC] border-0 px-4 py-2.5 text-sm text-slate-500 outline-none cursor-not-allowed font-medium shadow-sm"
                />
              </div>
              <div>
                <label className="text-[#047857] text-xs font-bold tracking-wide mb-1.5 block">Full Name</label>
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full rounded-xl bg-[#ECFDF5]/60 border-0 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:bg-white focus:ring-2 focus:ring-[#047857]/30 font-medium shadow-sm"
                />
              </div>
              <div>
                <label className="text-[#047857] text-xs font-bold tracking-wide mb-1.5 block">Mobile Phone</label>
                <input
                  type="tel"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  placeholder="+91 9876543210"
                  className="w-full rounded-xl bg-[#ECFDF5]/60 border-0 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:bg-white focus:ring-2 focus:ring-[#047857]/30 font-medium shadow-sm"
                />
              </div>
              <div>
                <label className="text-[#047857] text-xs font-bold tracking-wide mb-1.5 block">Address / Landmark</label>
                <input
                  type="text"
                  value={profileAddress}
                  onChange={(e) => setProfileAddress(e.target.value)}
                  placeholder="Main Market, Sector 18"
                  className="w-full rounded-xl bg-[#ECFDF5]/60 border-0 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:bg-white focus:ring-2 focus:ring-[#047857]/30 font-medium shadow-sm"
                />
              </div>

              <button
                onClick={handleSaveProfile}
                className="w-full bg-[#047857] hover:bg-[#065f46] text-white rounded-full py-3 text-xs font-extrabold tracking-wider uppercase transition shadow-md mt-2 cursor-pointer border-0 outline-none"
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

      {/* Floating 9:16 Promo Ad / Announcement Overlay (Realtime Admin Synced - Deep Emerald & Soft Mint Light Mode) */}
      {floatingAd && floatingAd.isActive && showFloatingAdModal && floatingAd.mediaUri && (
        <div id="floating-ad-container" className="fixed bottom-16 right-2 sm:bottom-5 sm:right-5 z-20 flex flex-col items-end pointer-events-auto">
          <div className="bg-white border-0 shadow-md rounded-2xl p-1.5 sm:p-2 max-w-[80px] sm:max-w-[120px] w-full relative">
            <button
              onClick={() => setShowFloatingAdModal(false)}
              className="absolute -top-1 -right-1 bg-[#047857] text-white w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center font-bold text-[9px] sm:text-[10px] shadow-sm z-20 hover:bg-[#065f46] cursor-pointer border-0 outline-none"
              title="Close Promo"
            >
              ✕
            </button>
            <div className="w-full aspect-[9/16] max-h-[90px] sm:max-h-[140px] rounded-xl overflow-hidden bg-[#ECFDF5] relative border-0">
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
                <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-slate-900/80 via-slate-900/40 to-transparent p-1 text-center">
                  <p className="text-[7.5px] sm:text-[9px] font-bold text-white leading-tight line-clamp-2">
                    {floatingAd.caption}
                  </p>
                </div>
              )}
            </div>
            <div className="mt-1 text-center">
              <span className="text-[7px] sm:text-[8px] font-black text-[#047857] uppercase tracking-wider block">
                SPECIAL OFFER
              </span>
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
              <button
                onClick={() => setAdminActiveTab('categories')}
                className={`text-xs font-extrabold px-3 py-1.5 rounded-xl transition cursor-pointer ${adminActiveTab === 'categories' ? 'bg-[#10B981] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
              >
                📁 Categories ({categoriesList.length})
              </button>
              <button
                onClick={() => setAdminActiveTab('banners')}
                className={`text-xs font-extrabold px-3 py-1.5 rounded-xl transition cursor-pointer ${adminActiveTab === 'banners' ? 'bg-[#10B981] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
              >
                🖼️ Banners ({bannersList.length})
              </button>
              <button
                onClick={() => setAdminActiveTab('store')}
                className={`text-xs font-extrabold px-3 py-1.5 rounded-xl transition cursor-pointer ${adminActiveTab === 'store' ? 'bg-[#10B981] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
              >
                🏪 Store & Map
              </button>
            </div>

            <button
              onClick={seedDefaultStoreSectionsToFirestore}
              className="w-full bg-[#10B981] hover:bg-emerald-600 text-white font-extrabold py-2 px-3 rounded-xl text-xs transition shadow-2xs cursor-pointer flex items-center justify-center space-x-1.5"
            >
              <span>🌱 Seed Default Store Sections & Products to Firestore</span>
            </button>

            <div className="flex-1 overflow-y-auto no-scrollbar space-y-2.5 pr-1">
              {adminActiveTab === 'users' ? (
                registeredUsers.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">No registered users or order customers found yet.</p>
                ) : (
                  registeredUsers.map((u) => {
                    const matchingOrders = (orders || []).filter(o =>
                      (u.id && o.userId && String(o.userId).toLowerCase() === String(u.id).toLowerCase()) ||
                      (u.email && o.userEmail && String(o.userEmail).toLowerCase() === String(u.email).toLowerCase()) ||
                      (u.phone && o.userPhone && String(o.userPhone).replace(/\D/g, '') === String(u.phone).replace(/\D/g, ''))
                    );
                    const orderCount = matchingOrders.length;
                    const totalSpent = matchingOrders.reduce((sum, o) => sum + Number(o.totalAmount || o.finalTotal || 0), 0);

                    return (
                      <div key={u.id || u.email} className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-1 text-xs">
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-slate-900 truncate">
                            {u.name || (u.email ? u.email.split("@")[0] : `Customer (${u.phone})`)}
                          </span>
                          <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-md ${u.authProvider?.toLowerCase() === 'google' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                            {u.authProvider?.toLowerCase() === 'google' ? 'Google' : (u.authProvider || 'Email & Mobile')}
                          </span>
                        </div>
                        {u.isProfileEdited && (
                          <p className="text-[9.5px] font-bold text-amber-600">Edited • Previous: {u.previousName || 'Customer'}</p>
                        )}
                        <p className="text-[10px] text-slate-600 truncate">Email: {u.email || "Not provided"}</p>
                        <p className="text-[10px] text-slate-600 truncate">Mobile: {u.phone || "Not provided"}</p>
                        <div className="flex justify-between items-center pt-0.5">
                          <p className="text-[10px] font-bold text-emerald-700">Orders Placed: {orderCount} • Status: Active</p>
                          {totalSpent > 0 && (
                            <p className="text-[10px] font-bold text-amber-700">Total Spent: ₹{totalSpent}</p>
                          )}
                        </div>
                      </div>
                    );
                  })
                )
              ) : adminActiveTab === 'sections' ? (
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
                        <div className="flex justify-between items-center space-x-2">
                          <input
                            type="text"
                            value={sec.title}
                            onChange={(e) => {
                              const updated = [...homeSections];
                              updated[idx].title = e.target.value;
                              setHomeSections(updated);
                            }}
                            onBlur={() => saveHomeSectionsToFirestore(homeSections)}
                            className="font-bold text-slate-900 bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs flex-1"
                          />
                          <select
                            value={sec.type || "ITEM"}
                            onChange={(e) => {
                              const updated = [...homeSections];
                              updated[idx].type = e.target.value;
                              setHomeSections(updated);
                              saveHomeSectionsToFirestore(updated);
                            }}
                            className="bg-white border border-slate-200 rounded-lg px-1.5 py-1 text-[11px] font-bold text-slate-800"
                          >
                            <option value="CATEGORY">Category Row</option>
                            <option value="ITEM">Product Grid</option>
                          </select>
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
                          <div className="flex items-center space-x-1">
                            <button
                              onClick={() => {
                                if (idx > 0) {
                                  const updated = [...homeSections];
                                  const temp = updated[idx];
                                  updated[idx] = updated[idx - 1];
                                  updated[idx - 1] = temp;
                                  updated.forEach((s, i) => s.position = i);
                                  setHomeSections(updated);
                                  saveHomeSectionsToFirestore(updated);
                                }
                              }}
                              disabled={idx === 0}
                              className="px-2 py-1 bg-white border border-slate-200 hover:bg-emerald-50 text-[#047857] font-extrabold rounded disabled:opacity-30 cursor-pointer text-xs"
                              title="Move Up"
                            >
                              ↑
                            </button>
                            <button
                              onClick={() => {
                                if (idx < homeSections.length - 1) {
                                  const updated = [...homeSections];
                                  const temp = updated[idx];
                                  updated[idx] = updated[idx + 1];
                                  updated[idx + 1] = temp;
                                  updated.forEach((s, i) => s.position = i);
                                  setHomeSections(updated);
                                  saveHomeSectionsToFirestore(updated);
                                }
                              }}
                              disabled={idx === homeSections.length - 1}
                              className="px-2 py-1 bg-white border border-slate-200 hover:bg-emerald-50 text-[#047857] font-extrabold rounded disabled:opacity-30 cursor-pointer text-xs"
                              title="Move Down"
                            >
                              ↓
                            </button>
                            <span className="text-[10px] font-semibold text-slate-500 pl-1">Pos: {idx + 1}</span>
                          </div>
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
              ) : adminActiveTab === 'categories' ? (
                <div className="space-y-3">
                  {/* Category Create / Edit Form */}
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2.5 text-xs">
                    <h4 className="font-extrabold text-slate-900">
                      {catEditingId ? "✏️ Edit Category" : "➕ Add New Category"}
                    </h4>
                    <input
                      type="text"
                      placeholder="Category Name (e.g. Dry Fruits & Nuts) *"
                      value={catNameInput}
                      onChange={(e) => setCatNameInput(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-bold"
                    />

                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-bold text-slate-500">Category Image (1:1 Fixed Aspect Ratio)</label>
                      <label className="block bg-[#E6F8EE] text-[#047857] text-center font-bold px-3 py-2 rounded-xl border border-[#047857] cursor-pointer hover:bg-emerald-100 transition text-xs">
                        📁 Pick Image File from Device (1:1 Center Cropped)
                        <input type="file" accept="image/*" onChange={handleCategoryImageFileSelect} className="hidden" />
                      </label>
                      <input
                        type="text"
                        placeholder="Or Image URL / Base64"
                        value={catImageInput}
                        onChange={(e) => setCatImageInput(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </div>

                    {catImageInput && (
                      <div className="flex items-center space-x-3 bg-white p-2 rounded-xl border border-slate-200">
                        <img
                          src={resolveMediaSrc(catImageInput)}
                          alt="Preview"
                          className="w-14 h-14 object-cover rounded-lg aspect-square border border-slate-300"
                        />
                        <div>
                          <span className="text-[10px] font-extrabold text-[#047857] uppercase block">1:1 Square Tile Preview</span>
                          <span className="text-[9px] text-slate-500 font-bold block">Framed & Compressed</span>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 items-center">
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 block">Display Order Index</label>
                        <input
                          type="number"
                          placeholder="0, 1, 2..."
                          value={catOrderInput}
                          onChange={(e) => setCatOrderInput(e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-bold"
                        />
                      </div>
                      <div className="flex items-center space-x-2 pt-3">
                        <input
                          type="checkbox"
                          id="catActiveCheck"
                          checked={catActiveInput}
                          onChange={(e) => setCatActiveInput(e.target.checked)}
                          className="w-4 h-4 text-[#047857] rounded border-slate-300 cursor-pointer"
                        />
                        <label htmlFor="catActiveCheck" className="text-xs font-bold text-slate-900 cursor-pointer">
                          Category Active
                        </label>
                      </div>
                    </div>

                    <div className="flex space-x-2 pt-1">
                      <button
                        onClick={async () => {
                          const name = catNameInput.trim();
                          if (!name) {
                            showToast("Please enter a category name");
                            return;
                          }
                          const docId = catEditingId || `cat_${Date.now()}`;
                          const catObj = {
                            id: docId,
                            name: name,
                            title: name,
                            imageUrl: catImageInput.trim(),
                            order: Number(catOrderInput || 0),
                            isActive: catActiveInput,
                            createdAt: Date.now()
                          };
                          await setDoc(doc(db, "categories", docId), catObj, { merge: true });
                          showToast(`Category '${name}' saved successfully!`);
                          setCatEditingId(null);
                          setCatNameInput("");
                          setCatImageInput("");
                          setCatOrderInput("0");
                          setCatActiveInput(true);
                        }}
                        className="flex-1 bg-[#10B981] hover:bg-emerald-600 text-white font-extrabold py-2 rounded-xl text-xs shadow transition cursor-pointer"
                      >
                        {catEditingId ? "Save Changes" : "+ Create Category"}
                      </button>

                      {catEditingId && (
                        <button
                          onClick={() => {
                            setCatEditingId(null);
                            setCatNameInput("");
                            setCatImageInput("");
                            setCatOrderInput("0");
                            setCatActiveInput(true);
                          }}
                          className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold px-3 py-2 rounded-xl text-xs transition cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Category List */}
                  <div className="space-y-2">
                    <h5 className="font-extrabold text-slate-700 text-xs">All Categories ({categoriesList.length})</h5>
                    {categoriesList.map((cat) => (
                      <div key={cat.id} className="bg-slate-50 border border-slate-200 rounded-2xl p-3 flex items-center justify-between space-x-2 text-xs">
                        <div className="flex items-center space-x-3 min-w-0">
                          <div className="w-11 h-11 rounded-lg bg-emerald-50 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                            {cat.imageUrl ? (
                              <img src={resolveMediaSrc(cat.imageUrl)} alt={cat.name} className="w-full h-full object-cover aspect-square" />
                            ) : (
                              <span className="text-base">🌾</span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <h6 className="font-extrabold text-slate-900 truncate">{cat.name}</h6>
                            <p className="text-[10px] text-slate-500 font-semibold">
                              Order: {cat.order} • Status: <span className={cat.isActive ? "text-emerald-700 font-extrabold" : "text-rose-600 font-extrabold"}>{cat.isActive ? "Active ✓" : "Hidden ✕"}</span>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center space-x-1 shrink-0">
                          <button
                            onClick={() => {
                              setCatEditingId(cat.id);
                              setCatNameInput(cat.name || cat.title || "");
                              setCatImageInput(cat.imageUrl || "");
                              setCatOrderInput(String(cat.order || 0));
                              setCatActiveInput(cat.isActive !== false);
                            }}
                            className="p-1.5 hover:bg-slate-200 rounded-lg text-slate-700 font-bold cursor-pointer"
                            title="Edit Category"
                          >
                            ✏️
                          </button>

                          <button
                            onClick={async () => {
                              if (window.confirm(`Are you sure you want to delete category '${cat.name}'?`)) {
                                await deleteDoc(doc(db, "categories", cat.id));
                                showToast(`Category '${cat.name}' deleted`);
                              }
                            }}
                            className="p-1.5 hover:bg-rose-100 text-rose-600 rounded-lg font-bold cursor-pointer"
                            title="Delete Category"
                          >
                            🗑️
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : adminActiveTab === 'banners' ? (
                <div className="space-y-3">
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2 text-xs">
                    <h4 className="font-extrabold text-slate-900">{bannerEditingId ? 'Edit Home Banner' : 'Add New Home Banner'}</h4>
                    <input
                      type="text"
                      placeholder="Banner Title / Admin Label"
                      value={bannerTitleInput}
                      onChange={(e) => setBannerTitleInput(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-bold"
                    />
                    <input
                      type="text"
                      placeholder="Banner Subtitle (Optional)"
                      value={bannerSubtitleInput}
                      onChange={(e) => setBannerSubtitleInput(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Badge Text (e.g. FLAT 20% OFF)"
                        value={bannerBadgeInput}
                        onChange={(e) => setBannerBadgeInput(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-bold"
                      />
                      <input
                        type="text"
                        placeholder="Image URL or Base64"
                        value={bannerImageInput}
                        onChange={(e) => setBannerImageInput(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </div>
                    <label className="block bg-[#E6F8EE] text-[#047857] text-center font-bold px-3 py-2 rounded-xl border border-[#047857] cursor-pointer hover:bg-emerald-100 transition">
                      🖼️ Pick Banner Image File from Device
                      <input type="file" accept="image/*" onChange={handleBannerFileSelect} className="hidden" />
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 block">Banner Slot</label>
                        <select
                          value={bannerSlotInput}
                          onChange={(e) => setBannerSlotInput(e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs text-slate-900 font-bold"
                        >
                          <option value="top_hero">Top Hero Banner</option>
                          <option value="carousel">Carousel Slide</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 block">Action Type</label>
                        <select
                          value={bannerTypeInput}
                          onChange={(e) => setBannerTypeInput(e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs text-slate-900 font-bold"
                        >
                          <option value="app_section">App Section</option>
                          <option value="category">Category</option>
                          <option value="product">Product</option>
                          <option value="external_url">External URL</option>
                        </select>
                      </div>
                    </div>
                    <input
                      type="text"
                      placeholder="Action Target (e.g. catalog, Spices & Masalas, or https://...)"
                      value={bannerTargetInput}
                      onChange={(e) => setBannerTargetInput(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                    />
                    <button
                      onClick={async () => {
                        const title = bannerTitleInput.trim();
                        const img = bannerImageInput.trim();
                        if (!img) {
                          showToast("Please select or enter a Banner Image");
                          return;
                        }

                        const docId = bannerEditingId || `banner_${Date.now()}`;
                        const bannerObj = {
                          id: docId,
                          slot: bannerSlotInput,
                          imageUrl: img,
                          title: title,
                          subtitle: bannerSubtitleInput.trim(),
                          badgeText: bannerBadgeInput.trim(),
                          buttonText: "Shop Now",
                          ctaText: "Shop Now",
                          actionType: bannerTypeInput,
                          actionTarget: bannerTargetInput.trim() || "catalog",
                          destinationType: bannerTypeInput,
                          destinationTarget: bannerTargetInput.trim() || "catalog",
                          order: Date.now(),
                          active: bannerActiveInput !== false,
                          isActive: bannerActiveInput !== false,
                          isEnabled: bannerActiveInput !== false,
                          updatedAt: Date.now()
                        };

                        await setDoc(doc(db, "banners", docId), bannerObj, { merge: true });
                        await setDoc(doc(db, "home_banners", docId), bannerObj, { merge: true });

                        const updatedList = (offerBanners || []).filter(b => b.id !== docId);
                        updatedList.push({
                          id: docId,
                          title: bannerObj.title,
                          subtitle: bannerObj.subtitle,
                          badgeText: bannerObj.badgeText,
                          buttonText: bannerObj.buttonText,
                          destinationTarget: bannerObj.destinationTarget,
                          imageUrl: bannerObj.imageUrl,
                          isEnabled: true,
                          active: true,
                          isActive: true
                        });
                        await setDoc(doc(db, "shiv_shakti_config", "banners"), { banners: updatedList }, { merge: true });

                        setBannerEditingId(null);
                        setBannerTitleInput("");
                        setBannerSubtitleInput("");
                        setBannerBadgeInput("");
                        setBannerImageInput("");
                        showToast("Banner published successfully!");
                      }}
                      className="w-full bg-[#10B981] hover:bg-emerald-600 text-white font-extrabold py-2 rounded-xl text-xs shadow transition cursor-pointer"
                    >
                      {bannerEditingId ? 'Save Banner Changes' : '+ Add Banner'}
                    </button>
                  </div>

                  {bannersList.length > 0 && (
                    <div className="flex justify-between items-center px-1 pt-1">
                      <span className="text-[10.5px] font-extrabold text-slate-500 uppercase tracking-wider">Active Banners ({bannersList.length})</span>
                      <button
                        onClick={async () => {
                          if (window.confirm("Are you sure you want to delete ALL banners from the store?")) {
                            setBannersList([]);
                            setOfferBanners([]);
                            try {
                              await setDoc(doc(db, "shiv_shakti_config", "banners"), { banners: [] });
                              showToast("All banners deleted from store!");
                            } catch (_e) {}
                          }
                        }}
                        className="text-rose-600 font-bold text-[10.5px] hover:underline cursor-pointer"
                      >
                        Delete All Banners 🗑️
                      </button>
                    </div>
                  )}

                  {(bannersList.length > 0 ? bannersList : DEFAULT_BANNERS).map((b) => (
                    <div key={b.id} className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-1.5 text-xs">
                      <div className="flex items-center space-x-3">
                        {b.imageUrl && (
                          <img src={resolveMediaSrc(b.imageUrl)} alt={b.title || "Banner"} className="w-12 h-12 object-cover rounded-lg border border-slate-200 flex-shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center space-x-2">
                            <span className="bg-emerald-100 text-emerald-800 text-[9px] font-black px-1.5 py-0.5 rounded uppercase">
                              {b.slot === "top_hero" ? "Top Hero" : "Carousel"}
                            </span>
                            <span className="text-[9.5px] text-slate-500 font-bold">{b.actionType || b.destinationType || "APP_SECTION"} ➔ {b.actionTarget || b.destinationTarget || "catalog"}</span>
                          </div>
                          <p className="font-extrabold text-slate-900 truncate mt-0.5">{b.title || "[Image-Only Banner]"}</p>
                        </div>
                      </div>
                      <div className="flex items-center justify-end space-x-2 pt-1 border-t border-slate-200">
                        <button
                          onClick={() => {
                            setBannerEditingId(b.id);
                            setBannerSlotInput(b.slot || "top_hero");
                            setBannerTitleInput(b.title || "");
                            setBannerSubtitleInput(b.subtitle || "");
                            setBannerBadgeInput(b.badgeText || "OFFER");
                            setBannerImageInput(b.imageUrl || "");
                            setBannerTypeInput(b.actionType || b.destinationType || "app_section");
                            setBannerTargetInput(b.actionTarget || b.destinationTarget || "catalog");
                          }}
                          className="text-emerald-700 font-bold text-[10px] hover:underline cursor-pointer"
                        >
                          Edit ✏️
                        </button>
                        <button
                          onClick={async () => {
                            if (b.id) {
                              try {
                                await deleteDoc(doc(db, "banners", b.id));
                                await deleteDoc(doc(db, "home_banners", b.id));
                              } catch (_e) {}
                            }
                            const updatedOfferBanners = (offerBanners || []).filter(x => x.id !== b.id);
                            setOfferBanners(updatedOfferBanners);
                            await setDoc(doc(db, "shiv_shakti_config", "banners"), { banners: updatedOfferBanners }, { merge: true });
                            const updatedBannersList = (bannersList || []).filter(x => x.id !== b.id);
                            setBannersList(updatedBannersList);
                            showToast("Banner deleted!");
                          }}
                          className="text-rose-600 font-bold text-[10px] hover:underline cursor-pointer"
                        >
                          Delete 🗑
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : adminActiveTab === 'store' ? (
                <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs">
                  <h4 className="font-extrabold text-slate-900 text-sm">Store Pickup Location & Google Maps URL</h4>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 block mb-1">Pickup Location Name / Address</label>
                    <input
                      type="text"
                      value={shopLocation}
                      onChange={(e) => setShopLocation(e.target.value)}
                      placeholder="e.g. Main Market, Fazilnagar, Kushinagar - 274401"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 block mb-1">Google Maps URL / Query</label>
                    <input
                      type="text"
                      value={shopMapsLocation}
                      onChange={(e) => setShopMapsLocation(e.target.value)}
                      placeholder="https://www.google.com/maps/search/?api=1&query=..."
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
                    />
                  </div>
                  <button
                    onClick={async () => {
                      await setDoc(doc(db, "shiv_shakti_config", "store_settings"), {
                        shopAddress: shopLocation,
                        shopMapsLocation: shopMapsLocation,
                        updatedAt: Date.now()
                      }, { merge: true });
                      showToast("Store pickup location & maps updated successfully!");
                    }}
                    className="w-full bg-[#10B981] hover:bg-emerald-600 text-white font-extrabold py-2.5 rounded-xl text-xs shadow transition cursor-pointer"
                  >
                    Save Store Settings
                  </button>
                </div>
              ) : null}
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

      {/* Official Counter Pickup Pass Verification Modal (Deep Emerald & Soft Mint Light Mode) */}
      {scannedVerifyId && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white max-w-sm w-full rounded-3xl p-5 shadow-2xl border-0 space-y-4 animate-scaleUp text-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <span className="material-symbols-outlined text-[#047857] text-xl">verified</span>
                <h3 className="font-bold text-sm text-slate-900">Store Pickup Pass Verification</h3>
              </div>
              <button
                onClick={() => {
                  setScannedVerifyId(null);
                  window.history.replaceState({}, document.title, window.location.pathname);
                }}
                className="text-slate-400 hover:text-slate-700 font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            {scannedOrder ? (
              <div className="space-y-3">
                <div className="bg-emerald-50 border-0 p-3 rounded-2xl text-center">
                  <span className="text-[10px] font-black uppercase text-[#047857] tracking-wider block">
                    ✓ AUTHENTIC COUNTER PICKUP PASS
                  </span>
                  <h4 className="font-black text-base text-slate-900 font-mono-num mt-1">
                    #{scannedOrder.orderId || scannedOrder.id}
                  </h4>
                </div>

                <div className="bg-[#FBF8F3] p-3 rounded-2xl border-0 text-xs space-y-1.5 text-slate-700">
                  <p><span className="font-bold text-slate-900">Customer:</span> {scannedOrder.userName || scannedOrder.customerName || "Customer"}</p>
                  <p><span className="font-bold text-slate-900">Phone:</span> {scannedOrder.userPhone || scannedOrder.customerPhone || "Not Provided"}</p>
                  <p><span className="font-bold text-slate-900">Status:</span> <span className="font-extrabold text-[#047857]">{scannedOrder.status || "Order Placed"}</span></p>
                  <p><span className="font-bold text-slate-900">Pickup Slot:</span> ⚡ {scannedOrder.pickupSlot || "In 30 Mins"}</p>
                  <p><span className="font-bold text-slate-900">Total Amount:</span> <span className="font-extrabold text-[#047857] font-mono-num">₹{scannedOrder.totalAmount || scannedOrder.finalTotal || 0}</span></p>
                </div>

                <div className="bg-[#FBF8F3] p-3 rounded-2xl border-0 max-h-32 overflow-y-auto no-scrollbar text-xs">
                  <p className="text-[9px] font-bold text-[#047857] uppercase tracking-wider mb-1">Items Summary:</p>
                  <p className="text-xs font-semibold text-slate-900 leading-tight">
                    {scannedOrder.itemsSummary || (scannedOrder.items ? scannedOrder.items.map(i => `${i.name} (x${i.qty})`).join(", ") : "Store Pickup Items")}
                  </p>
                </div>

                <button
                  onClick={() => {
                    showToast(`Pickup Pass #${scannedOrder.orderId || scannedOrder.id} Verified!`);
                    setScannedVerifyId(null);
                    window.history.replaceState({}, document.title, window.location.pathname);
                  }}
                  className="w-full bg-[#047857] hover:bg-[#065f46] text-white font-extrabold py-3 rounded-2xl text-xs shadow-sm transition cursor-pointer border-0 outline-none"
                >
                  Confirm Counter Handover ✓
                </button>
              </div>
            ) : (
              <div className="text-center py-4 space-y-3">
                <span className="material-symbols-outlined text-3xl text-[#047857]">search_off</span>
                <h4 className="font-bold text-sm text-slate-900">Order Verification ID #{scannedVerifyId}</h4>
                <p className="text-xs text-slate-500">Pass is active or undergoing counter verification. Show Order ID to counter manager.</p>
                <button
                  onClick={() => {
                    setScannedVerifyId(null);
                    window.history.replaceState({}, document.title, window.location.pathname);
                  }}
                  className="bg-[#047857] hover:bg-[#065f46] text-white font-bold px-5 py-2.5 rounded-xl text-xs shadow-sm cursor-pointer border-0 outline-none"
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
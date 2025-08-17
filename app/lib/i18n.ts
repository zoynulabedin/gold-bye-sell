// Internationalization (i18n) support for the Gold Trading Platform

export type Language = 'en' | 'ar' | 'fr';

export interface TranslationKeys {
  // Common
  common: {
    loading: string;
    error: string;
    success: string;
    cancel: string;
    confirm: string;
    save: string;
    edit: string;
    delete: string;
    search: string;
    filter: string;
    sort: string;
    next: string;
    previous: string;
    close: string;
    open: string;
    yes: string;
    no: string;
  };
  
  // Navigation
  nav: {
    home: string;
    products: string;
    dashboard: string;
    orders: string;
    messages: string;
    profile: string;
    login: string;
    register: string;
    logout: string;
    admin: string;
  };
  
  // Authentication
  auth: {
    login: string;
    register: string;
    email: string;
    password: string;
    confirmPassword: string;
    firstName: string;
    lastName: string;
    phone: string;
    forgotPassword: string;
    resetPassword: string;
    twoFactorCode: string;
    loginSuccess: string;
    loginError: string;
    registerSuccess: string;
    registerError: string;
  };
  
  // Products
  products: {
    title: string;
    description: string;
    price: string;
    weight: string;
    purity: string;
    type: string;
    certification: string;
    images: string;
    addProduct: string;
    editProduct: string;
    deleteProduct: string;
    buyNow: string;
    addToCart: string;
    negotiable: string;
    available: string;
    sold: string;
    goldBar: string;
    goldCoin: string;
    goldJewelry: string;
    goldOther: string;
  };
  
  // Orders
  orders: {
    orderHistory: string;
    orderDetails: string;
    orderStatus: string;
    orderDate: string;
    orderTotal: string;
    pending: string;
    confirmed: string;
    shipped: string;
    delivered: string;
    cancelled: string;
    refunded: string;
    trackOrder: string;
    cancelOrder: string;
  };
  
  // Dashboard
  dashboard: {
    welcome: string;
    overview: string;
    statistics: string;
    recentOrders: string;
    recentProducts: string;
    earnings: string;
    sales: string;
    purchases: string;
    notifications: string;
  };
  
  // Gold Prices
  goldPrices: {
    liveGoldPrices: string;
    pricePerOunce: string;
    pricePerGram: string;
    change24h: string;
    lastUpdated: string;
    refresh: string;
    priceAlert: string;
    setAlert: string;
  };
  
  // Chat
  chat: {
    messages: string;
    typeMessage: string;
    sendMessage: string;
    attachFile: string;
    online: string;
    offline: string;
    typing: string;
    markAsRead: string;
  };
  
  // Notifications
  notifications: {
    notifications: string;
    markAllRead: string;
    noNotifications: string;
    orderUpdate: string;
    newMessage: string;
    priceAlert: string;
    kycUpdate: string;
    paymentUpdate: string;
  };
}

// English translations
const en: TranslationKeys = {
  common: {
    loading: 'Loading...',
    error: 'Error',
    success: 'Success',
    cancel: 'Cancel',
    confirm: 'Confirm',
    save: 'Save',
    edit: 'Edit',
    delete: 'Delete',
    search: 'Search',
    filter: 'Filter',
    sort: 'Sort',
    next: 'Next',
    previous: 'Previous',
    close: 'Close',
    open: 'Open',
    yes: 'Yes',
    no: 'No'
  },
  nav: {
    home: 'Home',
    products: 'Products',
    dashboard: 'Dashboard',
    orders: 'Orders',
    messages: 'Messages',
    profile: 'Profile',
    login: 'Login',
    register: 'Register',
    logout: 'Logout',
    admin: 'Admin'
  },
  auth: {
    login: 'Login',
    register: 'Register',
    email: 'Email',
    password: 'Password',
    confirmPassword: 'Confirm Password',
    firstName: 'First Name',
    lastName: 'Last Name',
    phone: 'Phone',
    forgotPassword: 'Forgot Password?',
    resetPassword: 'Reset Password',
    twoFactorCode: '2FA Code',
    loginSuccess: 'Login successful',
    loginError: 'Login failed',
    registerSuccess: 'Registration successful',
    registerError: 'Registration failed'
  },
  products: {
    title: 'Title',
    description: 'Description',
    price: 'Price',
    weight: 'Weight',
    purity: 'Purity',
    type: 'Type',
    certification: 'Certification',
    images: 'Images',
    addProduct: 'Add Product',
    editProduct: 'Edit Product',
    deleteProduct: 'Delete Product',
    buyNow: 'Buy Now',
    addToCart: 'Add to Cart',
    negotiable: 'Negotiable',
    available: 'Available',
    sold: 'Sold',
    goldBar: 'Gold Bar',
    goldCoin: 'Gold Coin',
    goldJewelry: 'Gold Jewelry',
    goldOther: 'Other Gold'
  },
  orders: {
    orderHistory: 'Order History',
    orderDetails: 'Order Details',
    orderStatus: 'Order Status',
    orderDate: 'Order Date',
    orderTotal: 'Order Total',
    pending: 'Pending',
    confirmed: 'Confirmed',
    shipped: 'Shipped',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
    refunded: 'Refunded',
    trackOrder: 'Track Order',
    cancelOrder: 'Cancel Order'
  },
  dashboard: {
    welcome: 'Welcome',
    overview: 'Overview',
    statistics: 'Statistics',
    recentOrders: 'Recent Orders',
    recentProducts: 'Recent Products',
    earnings: 'Earnings',
    sales: 'Sales',
    purchases: 'Purchases',
    notifications: 'Notifications'
  },
  goldPrices: {
    liveGoldPrices: 'Live Gold Prices',
    pricePerOunce: 'Price per Ounce',
    pricePerGram: 'Price per Gram',
    change24h: '24h Change',
    lastUpdated: 'Last Updated',
    refresh: 'Refresh',
    priceAlert: 'Price Alert',
    setAlert: 'Set Alert'
  },
  chat: {
    messages: 'Messages',
    typeMessage: 'Type a message...',
    sendMessage: 'Send Message',
    attachFile: 'Attach File',
    online: 'Online',
    offline: 'Offline',
    typing: 'typing...',
    markAsRead: 'Mark as Read'
  },
  notifications: {
    notifications: 'Notifications',
    markAllRead: 'Mark all read',
    noNotifications: 'No notifications yet',
    orderUpdate: 'Order Update',
    newMessage: 'New Message',
    priceAlert: 'Price Alert',
    kycUpdate: 'KYC Update',
    paymentUpdate: 'Payment Update'
  }
};

// Arabic translations
const ar: TranslationKeys = {
  common: {
    loading: 'جاري التحميل...',
    error: 'خطأ',
    success: 'نجح',
    cancel: 'إلغاء',
    confirm: 'تأكيد',
    save: 'حفظ',
    edit: 'تعديل',
    delete: 'حذف',
    search: 'بحث',
    filter: 'تصفية',
    sort: 'ترتيب',
    next: 'التالي',
    previous: 'السابق',
    close: 'إغلاق',
    open: 'فتح',
    yes: 'نعم',
    no: 'لا'
  },
  nav: {
    home: 'الرئيسية',
    products: 'المنتجات',
    dashboard: 'لوحة التحكم',
    orders: 'الطلبات',
    messages: 'الرسائل',
    profile: 'الملف الشخصي',
    login: 'تسجيل الدخول',
    register: 'التسجيل',
    logout: 'تسجيل الخروج',
    admin: 'الإدارة'
  },
  auth: {
    login: 'تسجيل الدخول',
    register: 'التسجيل',
    email: 'البريد الإلكتروني',
    password: 'كلمة المرور',
    confirmPassword: 'تأكيد كلمة المرور',
    firstName: 'الاسم الأول',
    lastName: 'اسم العائلة',
    phone: 'الهاتف',
    forgotPassword: 'نسيت كلمة المرور؟',
    resetPassword: 'إعادة تعيين كلمة المرور',
    twoFactorCode: 'رمز المصادقة الثنائية',
    loginSuccess: 'تم تسجيل الدخول بنجاح',
    loginError: 'فشل تسجيل الدخول',
    registerSuccess: 'تم التسجيل بنجاح',
    registerError: 'فشل التسجيل'
  },
  products: {
    title: 'العنوان',
    description: 'الوصف',
    price: 'السعر',
    weight: 'الوزن',
    purity: 'النقاء',
    type: 'النوع',
    certification: 'الشهادة',
    images: 'الصور',
    addProduct: 'إضافة منتج',
    editProduct: 'تعديل المنتج',
    deleteProduct: 'حذف المنتج',
    buyNow: 'اشتري الآن',
    addToCart: 'أضف إلى السلة',
    negotiable: 'قابل للتفاوض',
    available: 'متوفر',
    sold: 'مباع',
    goldBar: 'سبيكة ذهب',
    goldCoin: 'عملة ذهبية',
    goldJewelry: 'مجوهرات ذهبية',
    goldOther: 'ذهب آخر'
  },
  orders: {
    orderHistory: 'تاريخ الطلبات',
    orderDetails: 'تفاصيل الطلب',
    orderStatus: 'حالة الطلب',
    orderDate: 'تاريخ الطلب',
    orderTotal: 'إجمالي الطلب',
    pending: 'في الانتظار',
    confirmed: 'مؤكد',
    shipped: 'تم الشحن',
    delivered: 'تم التسليم',
    cancelled: 'ملغي',
    refunded: 'مسترد',
    trackOrder: 'تتبع الطلب',
    cancelOrder: 'إلغاء الطلب'
  },
  dashboard: {
    welcome: 'مرحباً',
    overview: 'نظرة عامة',
    statistics: 'الإحصائيات',
    recentOrders: 'الطلبات الأخيرة',
    recentProducts: 'المنتجات الأخيرة',
    earnings: 'الأرباح',
    sales: 'المبيعات',
    purchases: 'المشتريات',
    notifications: 'الإشعارات'
  },
  goldPrices: {
    liveGoldPrices: 'أسعار الذهب المباشرة',
    pricePerOunce: 'السعر لكل أونصة',
    pricePerGram: 'السعر لكل جرام',
    change24h: 'التغيير خلال 24 ساعة',
    lastUpdated: 'آخر تحديث',
    refresh: 'تحديث',
    priceAlert: 'تنبيه السعر',
    setAlert: 'تعيين تنبيه'
  },
  chat: {
    messages: 'الرسائل',
    typeMessage: 'اكتب رسالة...',
    sendMessage: 'إرسال رسالة',
    attachFile: 'إرفاق ملف',
    online: 'متصل',
    offline: 'غير متصل',
    typing: 'يكتب...',
    markAsRead: 'تحديد كمقروء'
  },
  notifications: {
    notifications: 'الإشعارات',
    markAllRead: 'تحديد الكل كمقروء',
    noNotifications: 'لا توجد إشعارات بعد',
    orderUpdate: 'تحديث الطلب',
    newMessage: 'رسالة جديدة',
    priceAlert: 'تنبيه السعر',
    kycUpdate: 'تحديث التحقق من الهوية',
    paymentUpdate: 'تحديث الدفع'
  }
};

// French translations
const fr: TranslationKeys = {
  common: {
    loading: 'Chargement...',
    error: 'Erreur',
    success: 'Succès',
    cancel: 'Annuler',
    confirm: 'Confirmer',
    save: 'Enregistrer',
    edit: 'Modifier',
    delete: 'Supprimer',
    search: 'Rechercher',
    filter: 'Filtrer',
    sort: 'Trier',
    next: 'Suivant',
    previous: 'Précédent',
    close: 'Fermer',
    open: 'Ouvrir',
    yes: 'Oui',
    no: 'Non'
  },
  nav: {
    home: 'Accueil',
    products: 'Produits',
    dashboard: 'Tableau de bord',
    orders: 'Commandes',
    messages: 'Messages',
    profile: 'Profil',
    login: 'Connexion',
    register: 'S\'inscrire',
    logout: 'Déconnexion',
    admin: 'Admin'
  },
  auth: {
    login: 'Connexion',
    register: 'S\'inscrire',
    email: 'Email',
    password: 'Mot de passe',
    confirmPassword: 'Confirmer le mot de passe',
    firstName: 'Prénom',
    lastName: 'Nom',
    phone: 'Téléphone',
    forgotPassword: 'Mot de passe oublié?',
    resetPassword: 'Réinitialiser le mot de passe',
    twoFactorCode: 'Code 2FA',
    loginSuccess: 'Connexion réussie',
    loginError: 'Échec de la connexion',
    registerSuccess: 'Inscription réussie',
    registerError: 'Échec de l\'inscription'
  },
  products: {
    title: 'Titre',
    description: 'Description',
    price: 'Prix',
    weight: 'Poids',
    purity: 'Pureté',
    type: 'Type',
    certification: 'Certification',
    images: 'Images',
    addProduct: 'Ajouter un produit',
    editProduct: 'Modifier le produit',
    deleteProduct: 'Supprimer le produit',
    buyNow: 'Acheter maintenant',
    addToCart: 'Ajouter au panier',
    negotiable: 'Négociable',
    available: 'Disponible',
    sold: 'Vendu',
    goldBar: 'Lingot d\'or',
    goldCoin: 'Pièce d\'or',
    goldJewelry: 'Bijoux en or',
    goldOther: 'Autre or'
  },
  orders: {
    orderHistory: 'Historique des commandes',
    orderDetails: 'Détails de la commande',
    orderStatus: 'Statut de la commande',
    orderDate: 'Date de commande',
    orderTotal: 'Total de la commande',
    pending: 'En attente',
    confirmed: 'Confirmé',
    shipped: 'Expédié',
    delivered: 'Livré',
    cancelled: 'Annulé',
    refunded: 'Remboursé',
    trackOrder: 'Suivre la commande',
    cancelOrder: 'Annuler la commande'
  },
  dashboard: {
    welcome: 'Bienvenue',
    overview: 'Aperçu',
    statistics: 'Statistiques',
    recentOrders: 'Commandes récentes',
    recentProducts: 'Produits récents',
    earnings: 'Gains',
    sales: 'Ventes',
    purchases: 'Achats',
    notifications: 'Notifications'
  },
  goldPrices: {
    liveGoldPrices: 'Prix de l\'or en direct',
    pricePerOunce: 'Prix par once',
    pricePerGram: 'Prix par gramme',
    change24h: 'Changement 24h',
    lastUpdated: 'Dernière mise à jour',
    refresh: 'Actualiser',
    priceAlert: 'Alerte de prix',
    setAlert: 'Définir une alerte'
  },
  chat: {
    messages: 'Messages',
    typeMessage: 'Tapez un message...',
    sendMessage: 'Envoyer un message',
    attachFile: 'Joindre un fichier',
    online: 'En ligne',
    offline: 'Hors ligne',
    typing: 'tape...',
    markAsRead: 'Marquer comme lu'
  },
  notifications: {
    notifications: 'Notifications',
    markAllRead: 'Tout marquer comme lu',
    noNotifications: 'Aucune notification pour le moment',
    orderUpdate: 'Mise à jour de commande',
    newMessage: 'Nouveau message',
    priceAlert: 'Alerte de prix',
    kycUpdate: 'Mise à jour KYC',
    paymentUpdate: 'Mise à jour de paiement'
  }
};

// Translation store
const translations: Record<Language, TranslationKeys> = {
  en,
  ar,
  fr
};

// Get translation function
export function getTranslation(language: Language): TranslationKeys {
  return translations[language] || translations.en;
}

// Helper function to get nested translation
export function t(
  translations: TranslationKeys,
  key: string
): string {
  const keys = key.split('.');
  let result: any = translations;
  
  for (const k of keys) {
    result = result?.[k];
    if (result === undefined) {
      console.warn(`Translation key not found: ${key}`);
      return key;
    }
  }
  
  return result;
}

// Language detection
export function detectLanguage(request: Request): Language {
  // Check URL parameter
  const url = new URL(request.url);
  const langParam = url.searchParams.get('lang') as Language;
  if (langParam && translations[langParam]) {
    return langParam;
  }
  
  // Check Accept-Language header
  const acceptLanguage = request.headers.get('Accept-Language');
  if (acceptLanguage) {
    if (acceptLanguage.includes('ar')) return 'ar';
    if (acceptLanguage.includes('fr')) return 'fr';
  }
  
  // Default to English
  return 'en';
}

// RTL languages
export const RTL_LANGUAGES: Language[] = ['ar'];

export function isRTL(language: Language): boolean {
  return RTL_LANGUAGES.includes(language);
}

// Language names
export const LANGUAGE_NAMES: Record<Language, string> = {
  en: 'English',
  ar: 'العربية',
  fr: 'Français'
};

// Language flags
export const LANGUAGE_FLAGS: Record<Language, string> = {
  en: '🇺🇸',
  ar: '🇶🇦',
  fr: '🇫🇷'
};
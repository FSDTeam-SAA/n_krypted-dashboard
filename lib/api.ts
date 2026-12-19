import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import { getSession, signOut } from "next-auth/react";
import { buildDishFormData as createDishFormData, buildRestaurantFormData as createRestaurantFormData } from './form-data';

const rawBaseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:5000/api";
export const API_BASE_URL = rawBaseUrl.endsWith("/v1")
  ? rawBaseUrl.replace(/\/v1$/, "")
  : rawBaseUrl;

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" },
});

const SESSION_TOKEN_CACHE_MS = 60 * 1000;
let cachedSessionToken: { value?: string; expiresAt: number } | null = null;
let pendingSessionToken: Promise<string | undefined> | null = null;

async function getSessionToken(): Promise<string | undefined> {
  if (cachedSessionToken && cachedSessionToken.expiresAt > Date.now()) {
    return cachedSessionToken.value;
  }

  if (!pendingSessionToken) {
    pendingSessionToken = getSession()
      .then((session) => {
        if (session?.error === "RefreshAccessTokenError") {
          // The backend refresh token was rejected; the session is unusable.
          cachedSessionToken = null;
          void signOut({ callbackUrl: "/signin" });
          return undefined;
        }
        const value = session?.accessToken;
        cachedSessionToken = {
          value,
          // Never reuse a cached token past (or close to) its backend expiry.
          expiresAt: Math.min(
            Date.now() + SESSION_TOKEN_CACHE_MS,
            (session?.accessTokenExpires ?? Infinity) - 30 * 1000
          ),
        };
        return value;
      })
      .finally(() => {
        pendingSessionToken = null;
      });
  }

  return pendingSessionToken;
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return error instanceof Error ? error.message : fallback;
}

api.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    if (typeof window !== "undefined") {
      try {
        const sessionToken = await getSessionToken();
        if (sessionToken) {
          config.headers.Authorization = `Bearer ${sessionToken}`;
          return config;
        }
      } catch {
        // Fall through to the locally stored token.
      }

      const token = localStorage.getItem("nk_access_token");
      if (token) config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) cachedSessionToken = null;
    return Promise.reject(error);
  }
);

export interface UserItem {
  _id: string;
  name: string;
  email: string;
  phoneNumber?: string;
  role?: string;
  isVerified?: boolean;
  avatar?: string;
  image?: string;
  country?: string;
  cityState?: string;
  createdAt?: string;
  updatedAt?: string;
  checkInCount: number;
  reviewCount: number;
  status: "Aktiv" | "Inaktiv";
}

export interface RestaurantOwnerItem {
  _id: string;
  name: string;
  email: string;
  phoneNumber?: string;
  country?: string;
  cityState?: string;
  avatar?: string;
  role: "restaurant_owner";
  isVerified: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface RestaurantOwnerPayload {
  name: string;
  email: string;
  password?: string;
  phoneNumber?: string;
  country?: string;
  cityState?: string;
}

export interface CategoryItem {
  _id: string;
  categoryName: string;
}

export type PhotoCategory = "interior" | "exterior" | "other";

/** The restaurant's full menu: one PDF or one image. */
export interface RestaurantMenu {
  url: string;
  type: "pdf" | "image";
  uploadedAt?: string;
}

export interface RestaurantItem {
  menu?: RestaurantMenu | null;
  categories?: string[];
  contactEmail?: string;
  contactPhone?: string;
  openingHoursSchedule?: OpeningHour[];
  timeZone?: string;
  opensAt?: string;
  leadImage?: string;
  priceRange?: string;
  showTeamReviews?: boolean;
  healthNotice?: string;
  safetyComment?: string;
  safetyDisclaimer?: string;
  _id: string;
  title: string;
  shortDescription?: string;
  description: string;
  price: number;
  location?: {
    country?: string;
    city?: string;
    address?: string;
    latitude?: number;
    longitude?: number;
  };
  owner?: RestaurantOwnerItem | string;
  approvalStatus: "pending" | "approved" | "rejected";
  rejectionReason?: string;
  dishes: DishItem[];
  images: string[];
  photoCategories?: PhotoCategory[];
  offers: string[];
  status: "activate" | "deactivate";
  category?: CategoryItem | string;
  rating: number;
  reviewCount: number;
  totalCheckIns: number;
  createdAt?: string;
}

export interface DishItem {
  tags?: string[];
  leadImage?: string;
  rating?: number;
  reviewCount?: number;
  _id: string;
  name: string;
  description?: string;
  price: number;
  image?: string;
  images?: string[];
  category?: string;
  specialtyDescription?: string;
  ingredients?: string[];
  preparationProcess?: string;
  isSignatureDish: boolean;
  /** Position (1-3) among the restaurant's signature dishes; null when not a signature dish. */
  signatureOrder?: number | null;
  isActive: boolean;
}

export interface RestaurantPayload {
  categories?: string[];
  contactEmail?: string;
  contactPhone?: string;
  openingHours?: OpeningHour[];
  timeZone?: string;
  opensAt?: string;
  priceRange?: string;
  leadImageIndex?: number;
  showTeamReviews?: boolean;
  signatureDishes?: SignatureDraft[];
  title: string;
  shortDescription?: string;
  description: string;
  price?: number;
  category?: string;
  images?: string[];
  imageFiles?: File[];
  photoCategories?: PhotoCategory[];
  offers?: string[];
  location: {
    address: string;
    city: string;
    country: string;
    latitude: number;
    longitude: number;
  };
}

export interface OpeningHour { day: string; open: string; close: string; closed: boolean }
export interface SignatureDraft { clientId?: string; name: string; description: string; price: number; imageFiles: File[]; signatureOrder?: number }
export interface CatalogEntry { _id: string; kind: 'city' | 'tag'; name: string; country: string; active: boolean }
export interface AppSettings { instagramUrl: string; tiktokUrl: string; contactEmail: string; contactPhone: string; contactAddress: string; showTeamReviews: boolean }
export interface PromotionItem { _id: string; restaurant: { _id: string; name: string }; dish?: { _id: string; name: string }; title: string; text: string; bannerUrl: string; discountType: 'none' | 'percent' | 'amount'; discountValue: number; startsAt: string; endsAt: string; active: boolean }
export const featureApi = {
  entries: async (): Promise<CatalogEntry[]> => (await api.get('/admin/catalog')).data.data,
  saveEntry: async (data: Omit<CatalogEntry, '_id'>, id?: string) => id ? api.put(`/admin/catalog/${id}`, data) : api.post('/admin/catalog', data),
  settings: async (): Promise<AppSettings> => (await api.get('/content/app-settings')).data.settings,
  saveSettings: async (data: AppSettings) => api.put('/content/app-settings', data),
  promotions: async (): Promise<PromotionItem[]> => (await api.get('/admin/promotions')).data.data,
  savePromotion: async (data: Omit<PromotionItem, '_id' | 'restaurant' | 'dish'> & { restaurant: string; dish?: string | null }, id?: string) => id ? api.put(`/admin/promotions/${id}`, data) : api.post('/admin/promotions', data),
  moderate: async (id: string, status: 'active' | 'hidden') => api.patch(`/admin/reviews/${id}/status`, { status }),
  teamReview: async (data: { restaurantId: string; dishId?: string; rating: number; comment: string; status: string }) => api.post('/admin/team-reviews', data),
};

export interface AdminRestaurantPayload extends RestaurantPayload {
  owner: {
    name: string;
    email: string;
    password: string;
    phoneNumber?: string;
  };
}

export interface DishPayload {
  tags?: string[];
  leadImageIndex?: number;
  name: string;
  description?: string;
  price: number;
  image?: string;
  images?: string[];
  imageFiles?: File[];
  category?: string;
  specialtyDescription?: string;
  ingredients?: string[];
  preparationProcess?: string;
  isSignatureDish?: boolean;
  signatureOrder?: number | null;
  /** On edit: when the position is taken, give that dish this dish's old position. */
  swapSignatureOrder?: boolean;
  isActive?: boolean;
}

export interface ReviewItem {
  reviewType?: 'customer' | 'sd_admin';
  status?: 'active' | 'hidden' | 'deleted';
  adminAuthor?: { _id: string; name: string };
  _id: string;
  userID?: {
    _id: string;
    name: string;
    email: string;
    avatar?: string;
  };
  dealID?: {
    _id: string;
    title: string;
    images?: string[];
    location?: { country?: string; city?: string };
    category?: CategoryItem | string;
    dishes?: DishItem[];
  };
  dishID?: string | DishItem;
  checkInID?: {
    _id: string;
    checkedInAt: string;
    partySize: number;
    distanceMeters: number;
    status: "verified";
  };
  restaurantName?: string;
  restaurantLocation?: string;
  restaurantAvatar?: string;
  dishName?: string;
  dishImage?: string;
  mealCategory?: string;
  reviewComment: string;
  ratings: number;
  createdAt?: string;
}

export interface ReviewRestaurantSummary {
  restaurantId: string;
  restaurantName: string;
  restaurantImages: string[];
  location?: { address?: string; city?: string; country?: string };
  totalReviews: number;
  averageRating: number;
  latestReviewAt?: string;
}

export interface LegalContent {
  impressumHtml: string;
  termsHtml: string;
  privacyHtml: string;
  updatedAt?: string | null;
}

export interface CheckInItem {
  _id: string;
  userId?: {
    _id: string;
    name: string;
    email: string;
    avatar?: string;
    phoneNumber?: string;
  };
  restaurantId?: {
    _id: string;
    title: string;
    images?: string[];
    location?: { address?: string; city?: string; country?: string };
  };
  restaurantName?: string;
  restaurantLocation?: string;
  restaurantImage?: string;
  checkedInAt: string;
  partySize: number;
  distanceMeters: number;
  status: "verified";
}

export interface DashboardStats {
  totalUsers: number;
  totalRestaurants: number;
  totalReviews: number;
  totalCheckIns: number;
  activeRestaurantsPercent: number;
  userGrowthData: { month: string; users: number }[];
  restaurantWeeklyData: { day: string; active: number; total: number }[];
}

export interface MetaPagination {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  itemsPerPage: number;
}

export interface BulkDeleteResponse {
  success: boolean;
  deletedCount: number;
  skippedCount?: number;
  message?: string;
}

interface RawUser
  extends Omit<UserItem, "checkInCount" | "reviewCount" | "status"> {
  checkInCount?: number;
  reviewCount?: number;
  status?: string;
}

interface RawRestaurant extends Partial<RestaurantItem> {
  _id: string;
  title: string;
  description: string;
  price: number;
}

type RawReview = ReviewItem;

const emptyMeta = (
  params: { page?: number; limit?: number } | undefined,
  totalItems: number
): MetaPagination => {
  const itemsPerPage = params?.limit ?? 10;
  return {
    currentPage: params?.page ?? 1,
    totalPages: Math.ceil(totalItems / itemsPerPage),
    totalItems,
    itemsPerPage,
  };
};

const mapUser = (user: RawUser): UserItem => ({
  ...user,
  checkInCount: user.checkInCount ?? 0,
  reviewCount: user.reviewCount ?? 0,
  // Account status (active/pending/blocked) decides; isVerified is the fallback.
  status: (user.status ? user.status === "active" : user.isVerified) ? "Aktiv" : "Inaktiv",
});

const mapRestaurant = (deal: RawRestaurant): RestaurantItem => ({
  ...deal,
  _id: deal._id,
  title: deal.title,
  shortDescription: deal.shortDescription,
  description: deal.description,
  price: deal.price,
  location: deal.location,
  owner: deal.owner,
  approvalStatus: deal.approvalStatus ?? "approved",
  rejectionReason: deal.rejectionReason,
  dishes: deal.dishes ?? [],
  images: deal.images ?? [],
  offers: deal.offers ?? [],
  status: deal.status === "activate" ? "activate" : "deactivate",
  category: deal.category,
  rating: deal.rating ?? 0,
  reviewCount: deal.reviewCount ?? 0,
  totalCheckIns: deal.totalCheckIns ?? 0,
  createdAt: deal.createdAt,
});

const mapReview = (review: RawReview): ReviewItem => {
  const deal = review.dealID;
  const location = [deal?.location?.city, deal?.location?.country]
    .filter(Boolean)
    .join(", ");
  const category = deal?.category;
  // The backend populates dishID as a full dish object.
  const dish =
    review.dishID && typeof review.dishID === "object"
      ? review.dishID
      : deal?.dishes?.find((item) => item._id === review.dishID);

  return {
    ...review,
    restaurantName: deal?.title,
    restaurantLocation: location || undefined,
    restaurantAvatar: deal?.images?.[0],
    dishName: review.dishName,
    dishImage: dish?.image || deal?.images?.[0],
    mealCategory:
      dish?.category ||
      (typeof category === "object" ? category.categoryName : undefined),
  };
};

export const authApi = {
  login: async (credentials: { email: string; password: string }) => {
    const response = await api.post("/auth/login", credentials);
    if (response.data?.token && typeof window !== "undefined") {
      localStorage.setItem("nk_access_token", response.data.token);
      localStorage.setItem("nk_user", JSON.stringify(response.data.data));
    }
    return response.data;
  },
  forgotPassword: async (data: { email: string }) =>
    (await api.post("/auth/forgot-password", data)).data,
  // The token returned here is a password-reset token, not an access token,
  // so it must not be stored as the API bearer token.
  verifyOtp: async (data: { email: string; code: string }) =>
    (await api.post("/auth/verify", data)).data,
  resetPassword: async (data: {
    token?: string;
    email: string;
    password: string;
  }) => (await api.post("/auth/reset-password", data)).data,
  changePassword: async (data: {
    currentPassword: string;
    newPassword: string;
    userId: string;
  }) => (await api.post("/auth/change-password", data)).data,
  updateProfile: async (formData: FormData) =>
    (
      await api.put("/auth/update-profile", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
    ).data,
  updateProfileJson: async (data: {
    userId: string;
    name?: string;
    phoneNumber?: string;
    country?: string;
    cityState?: string;
    avatar?: string;
  }) => (await api.put("/auth/update-profile", data)).data,
  getUserById: async (id: string) =>
    mapUser((await api.get(`/auth/single-user/${id}`)).data.data),
};

export const userApi = {
  getAllUsers: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
  }): Promise<{ data: UserItem[]; meta: MetaPagination }> => {
    const response = await api.get("/auth/all/user", { params });
    const users: RawUser[] = response.data?.data ?? [];
    return {
      data: users.map(mapUser),
      meta: response.data?.meta ?? emptyMeta(params, users.length),
    };
  },
  getUserById: async (id: string): Promise<UserItem> => {
    const [userResponse, checkInsResponse, reviewsResponse] = await Promise.all([
      api.get(`/auth/single-user/${id}`),
      api.get(`/check-ins/user/${id}`, { params: { page: 1, limit: 1 } }),
      api.get("/reviews", { params: { userId: id, page: 1, limit: 1 } }),
    ]);
    return mapUser({
      ...userResponse.data.data,
      checkInCount: checkInsResponse.data?.meta?.totalItems ?? 0,
      reviewCount: reviewsResponse.data?.meta?.totalItems ?? 0,
    });
  },
  bulkDeleteUsers: async (ids: string[]): Promise<BulkDeleteResponse> =>
    (await api.delete("/auth/delete/users", { data: { ids } })).data,
};

export const restaurantOwnerApi = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
  }): Promise<{ data: RestaurantOwnerItem[]; meta: MetaPagination }> => {
    const response = await api.get("/auth/restaurant-owners", {
      params: {
        page: params?.page ?? 1,
        limit: params?.limit ?? 10,
        search: params?.search || undefined,
      },
    });
    const owners: RestaurantOwnerItem[] = response.data?.data ?? [];
    return {
      data: owners,
      meta: response.data?.meta ?? emptyMeta(params, owners.length),
    };
  },
  create: async (data: RestaurantOwnerPayload): Promise<RestaurantOwnerItem> =>
    (await api.post("/auth/restaurant-owners", data)).data.data,
  update: async (
    id: string,
    data: RestaurantOwnerPayload
  ): Promise<RestaurantOwnerItem> =>
    (await api.put(`/auth/restaurant-owners/${id}`, data)).data.data,
};

const mapCheckIn = (checkIn: CheckInItem): CheckInItem => {
  const restaurant = checkIn.restaurantId;
  const location = [
    restaurant?.location?.address,
    restaurant?.location?.city,
    restaurant?.location?.country,
  ]
    .filter(Boolean)
    .join(", ");
  return {
    ...checkIn,
    restaurantName: restaurant?.title,
    restaurantLocation: location || undefined,
    restaurantImage: restaurant?.images?.[0],
  };
};

export const checkInApi = {
  getAll: async (
    role: "admin" | "restaurant_owner",
    params?: { page?: number; limit?: number; restaurantId?: string; from?: string; to?: string }
  ): Promise<{
    data: CheckInItem[];
    meta: MetaPagination;
    stats: { total: number; today: number };
  }> => {
    const endpoint = role === "restaurant_owner" ? "/check-ins/owner" : "/check-ins/admin";
    const response = await api.get(endpoint, { params });
    const checkIns: CheckInItem[] = response.data?.data ?? [];
    return {
      data: checkIns.map(mapCheckIn),
      meta: response.data?.meta ?? emptyMeta(params, checkIns.length),
      stats: response.data?.stats ?? { total: checkIns.length, today: 0 },
    };
  },
  getForUser: async (userId: string): Promise<CheckInItem[]> => {
    const response = await api.get(`/check-ins/user/${userId}`, {
      params: { page: 1, limit: 100 },
    });
    const checkIns: CheckInItem[] = response.data?.data ?? [];
    return checkIns.map(mapCheckIn);
  },
};

export const restaurantApi = {
  getAllRestaurants: async (params?: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
  }): Promise<{ data: RestaurantItem[]; meta: MetaPagination }> => {
    const response = await api.get("/manage/deals", {
      params: {
        page: params?.page ?? 1,
        limit: params?.limit ?? 10,
        title: params?.search || undefined,
        status: params?.status || undefined,
      },
    });
    const deals: RawRestaurant[] = response.data?.restaurants ?? [];
    return {
      data: deals.map(mapRestaurant),
      meta: response.data?.pagination ?? emptyMeta(params, deals.length),
    };
  },
  getRestaurantById: async (id: string): Promise<RestaurantItem> => {
    const response = await api.get(`/manage/deals/${id}`);
    return mapRestaurant(response.data.restaurant);
  },
  getMine: async (): Promise<RestaurantItem | null> => {
    const response = await api.get("/owner/restaurant");
    return response.data.restaurant ? mapRestaurant(response.data.restaurant) : null;
  },
  submitMine: async (data: RestaurantPayload): Promise<RestaurantItem> => {
    const response = await api.post(
      "/owner/restaurant",
      createRestaurantFormData(data),
      { headers: { "Content-Type": "multipart/form-data" } }
    );
    return mapRestaurant(response.data.restaurant);
  },
  resubmitMine: async (id: string, data: RestaurantPayload): Promise<RestaurantItem> => {
    const response = await api.put(
      `/owner/restaurant/${id}`,
      createRestaurantFormData(data),
      { headers: { "Content-Type": "multipart/form-data" } }
    );
    return mapRestaurant(response.data.restaurant);
  },
  createWithOwner: async (data: AdminRestaurantPayload): Promise<RestaurantItem> => {
    const response = await api.post(
      "/admin/restaurants",
      createRestaurantFormData(data),
      { headers: { "Content-Type": "multipart/form-data" } }
    );
    return mapRestaurant(response.data.restaurant);
  },
  updateRestaurant: async (id: string, data: RestaurantPayload): Promise<RestaurantItem> => {
    const response = await api.put(
      `/admin/restaurants/${id}`,
      createRestaurantFormData(data),
      { headers: { "Content-Type": "multipart/form-data" } }
    );
    return mapRestaurant(response.data.restaurant);
  },
  updateApproval: async (
    id: string,
    status: "approved" | "rejected",
    rejectionReason?: string
  ): Promise<RestaurantItem> => {
    const response = await api.patch(`/admin/restaurants/${id}/approval`, {
      status,
      rejectionReason,
    });
    return mapRestaurant(response.data.restaurant);
  },
  addDish: async (id: string, data: DishPayload): Promise<RestaurantItem> => {
    const formData = createDishFormData(data);
    const response = await api.post(`/restaurants/${id}/dishes`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return mapRestaurant(response.data.restaurant);
  },
  updateDish: async (id: string, dishId: string, data: DishPayload): Promise<RestaurantItem> => {
    const formData = createDishFormData(data);
    const response = await api.put(`/restaurants/${id}/dishes/${dishId}`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return mapRestaurant(response.data.restaurant);
  },
  deleteDish: async (id: string, dishId: string): Promise<RestaurantItem> => {
    const response = await api.delete(`/restaurants/${id}/dishes/${dishId}`);
    return mapRestaurant(response.data.restaurant);
  },
  uploadMenu: async (id: string, file: File): Promise<RestaurantItem> => {
    const formData = new FormData();
    formData.append("menu", file);
    const response = await api.post(`/restaurants/${id}/menu`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return mapRestaurant(response.data.restaurant);
  },
  deleteMenu: async (id: string): Promise<RestaurantItem> => {
    const response = await api.delete(`/restaurants/${id}/menu`);
    return mapRestaurant(response.data.restaurant);
  },
  toggleStatus: async (id: string) =>
    (await api.patch(`/deals/${id}/status`)).data,
  bulkDeleteRestaurants: async (ids: string[]): Promise<BulkDeleteResponse> =>
    (await api.delete("/deals/bulk", { data: { ids } })).data,
};

export const reviewApi = {
  getRestaurantSummaries: async (params?: {
    page?: number;
    limit?: number;
  }): Promise<{ data: ReviewRestaurantSummary[]; meta: MetaPagination }> => {
    const response = await api.get('/review-restaurants', { params });
    const data: ReviewRestaurantSummary[] = response.data?.data ?? [];
    return {
      data,
      meta: response.data?.meta ?? emptyMeta(params, data.length),
    };
  },
  getAllReviews: async (params?: {
    page?: number;
    limit?: number;
    userId?: string;
    dealId?: string;
  }): Promise<{ data: ReviewItem[]; meta: MetaPagination }> => {
    const response = await api.get("/reviews", { params });
    const reviews: RawReview[] = response.data?.data ?? [];
    return {
      data: reviews.map(mapReview),
      meta: response.data?.meta ?? emptyMeta(params, reviews.length),
    };
  },
  getReviewsByDeal: async (dealId: string) =>
    reviewApi.getAllReviews({ dealId }),
  updateReview: async (
    id: string,
    data: { reviewComment: string; ratings: number }
  ): Promise<ReviewItem> => {
    const response = await api.put(`/reviews/${id}`, data);
    return mapReview(response.data.review);
  },
  deleteReview: async (id: string): Promise<void> => {
    await api.delete(`/reviews/${id}`);
  },
  bulkDeleteReviews: async (ids: string[]): Promise<BulkDeleteResponse> =>
    (await api.delete("/reviews/bulk", { data: { ids } })).data,
};

export const contentApi = {
  getLegalContent: async (): Promise<LegalContent> => {
    const response = await api.get('/content/legal');
    return response.data?.content ?? { termsHtml: '', privacyHtml: '', impressumHtml: '' };
  },
  updateLegalContent: async (payload: {
    termsHtml?: string;
    privacyHtml?: string;
    impressumHtml?: string;
  }): Promise<LegalContent> => {
    const response = await api.put('/content/legal', payload);
    return response.data?.content;
  },
};

export const statsApi = {
  getDashboardStats: async (): Promise<DashboardStats> => {
    const response = await api.get("/dashboard/stats");
    const stats = response.data?.data ?? {};
    const totalRestaurants = stats.totalDeals ?? 0;
    const activeRestaurants = stats.activeDeals ?? 0;
    return {
      totalUsers: stats.totalCustomers ?? 0,
      totalRestaurants,
      totalReviews: stats.totalReviews ?? 0,
      totalCheckIns: stats.totalCheckIns ?? 0,
      activeRestaurantsPercent:
        totalRestaurants > 0
          ? Math.round((activeRestaurants / totalRestaurants) * 100)
          : 0,
      userGrowthData: stats.userGrowthData ?? [],
      restaurantWeeklyData: stats.restaurantWeeklyData ?? [],
    };
  },
};

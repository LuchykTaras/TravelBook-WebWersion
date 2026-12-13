export type AttractionCategory = "Museum" | "Park" | "Restaurant" | "Hotel" | "Other";
export type ExpenseCategory = "Housing" | "Transport" | "Food" | "Attractions" | "Other";

export type MediaRef = {
  id: string;
  name: string;
  type: string;
  size: number;
};

export type Attraction = {
  id: string;
  name: string;
  category: AttractionCategory;
  address: string;
  entryPrice: number;
  rating: number;
};

export type City = {
  id: string;
  name: string;
  country: string;
  description: string;
  image?: MediaRef | null;
  attractions: Attraction[];
};

export type Tradition = {
  id: string;
  title: string;
  description: string;
  country: string;
  cityOrVillage: string;
  category: string;
  image?: MediaRef | null;
  video?: MediaRef | null;
};

export type TravelRoute = {
  id: string;
  name: string;
  createdDate: string;
  cityIds: string[];
};

export type Expense = {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string;
};

export type Budget = {
  totalAmount: number;
  expenses: Expense[];
};

export type AppState = {
  cities: City[];
  traditions: Tradition[];
  routes: TravelRoute[];
  budget: Budget;
};

export const EMPTY_STATE: AppState = {
  cities: [],
  traditions: [],
  routes: [],
  budget: { totalAmount: 0, expenses: [] },
};

export const attractionCategoryLabels: Record<AttractionCategory, string> = {
  Museum: "Музей",
  Park: "Парк",
  Restaurant: "Ресторан",
  Hotel: "Готель",
  Other: "Інше",
};

export const expenseCategoryLabels: Record<ExpenseCategory, string> = {
  Housing: "Житло",
  Transport: "Транспорт",
  Food: "Їжа",
  Attractions: "Визначні місця",
  Other: "Інше",
};

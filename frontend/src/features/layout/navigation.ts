import type { Role } from "../../shared/domain";
import { MANAGEMENT_ROLES } from "../../shared/domain";
import type { IconName } from "../../shared/ui";

export interface NavigationItem {
  to: string;
  label: string;
  icon: IconName;
  roles?: Role[];
}

export interface NavigationGroup {
  title: string;
  items: NavigationItem[];
}

export const navigation: NavigationGroup[] = [
  {
    title: "Зміна",
    items: [
      { to: "/", label: "Огляд", icon: "dashboard" },
      { to: "/sales/new", label: "Продаж", icon: "sales" },
      { to: "/incoming", label: "Прихід", icon: "incoming" },
      { to: "/write-off", label: "Списання", icon: "writeOff" },
      { to: "/inventory", label: "Інвентаризація", icon: "inventory" },
    ],
  },
  {
    title: "Облік",
    items: [
      { to: "/products", label: "Інгредієнти", icon: "ingredients" },
      { to: "/menu", label: "Меню і техкарти", icon: "menu" },
      { to: "/orders", label: "Замовлення", icon: "orders" },
      { to: "/transactions", label: "Журнал операцій", icon: "journal" },
      { to: "/sales", label: "Історія продажів", icon: "reports" },
      { to: "/suppliers", label: "Постачальники", icon: "suppliers" },
    ],
  },
  {
    title: "Керування",
    items: [
      { to: "/analytics", label: "Аналітика", icon: "analytics", roles: MANAGEMENT_ROLES },
      { to: "/reports", label: "Звіти", icon: "download", roles: MANAGEMENT_ROLES },
      { to: "/users", label: "Працівники", icon: "users", roles: ["ADMIN"] },
    ],
  },
];

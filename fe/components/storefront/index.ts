/**
 * Bộ thành phần dùng chung cửa hàng — ticket #137 (WEB-2b · HN02).
 * Mọi component chỉ dùng token design-system (docs/design-system.md mục 1),
 * không hex/cỡ chữ rời; hiển thị đúng 390px và 1366px.
 */
export { StoreButton, storeButtonVariants, type StoreButtonProps } from "./button";
export { Price, formatVnd, type PriceProps } from "./price";
export { StoreBadge, StockBadge, type StoreBadgeStatus } from "./badge";
export { StoreSkeleton } from "./skeleton";
export { EmptyState } from "./empty-state";
export { StoreField, storeInputClasses } from "./form-field";
export { QuantityStepper } from "./quantity-stepper";
export { VariantPicker, type VariantChoice } from "./variant-picker";
export { ProductCard, type StoreProductCardModel } from "./product-card";

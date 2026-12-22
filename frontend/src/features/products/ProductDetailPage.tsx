import { useParams } from "react-router-dom";
import { MANAGEMENT_ROLES, StockStatusBadge } from "../../shared/domain";
import { joinMeta } from "../../shared/lib/format";
import { PageHeader, QueryView } from "../../shared/ui";
import { useAuth } from "../auth";
import { useProduct } from "./api";
import { ProductActions } from "./ProductActions";
import { ProductMovementView } from "./ProductMovementView";
import { ProductOperationsCard } from "./ProductOperationsCard";

const backTo = { to: "/products", label: "До інгредієнтів" };

export function ProductDetailPage() {
  const { id } = useParams();
  const { hasRole } = useAuth();
  const productQuery = useProduct(id);

  return (
    <QueryView query={productQuery}>
      {(product) => (
        <>
          <PageHeader
            title={
              <span className="inline-flex flex-wrap items-center gap-3">
                {product.name}
                <StockStatusBadge status={product.status} />
              </span>
            }
            description={joinMeta(product.category, product.sku, product.barcode, product.supplier?.name, !product.is_active && "неактивний")}
            backTo={backTo}
            actions={hasRole(MANAGEMENT_ROLES) && <ProductActions product={product} />}
          />
          <ProductMovementView product={product} />
          <ProductOperationsCard product={product} />
        </>
      )}
    </QueryView>
  );
}

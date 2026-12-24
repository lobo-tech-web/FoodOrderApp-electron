import { useState, useCallback } from "react";

// ---- Material UI ----
import { Avatar, Button, Chip } from "@mui/material";
// Icons
import { Edit, Fastfood, CheckCircle, Cancel } from "@mui/icons-material";
// ---------------------

// ---- Context ----
import { useProducts } from "@/context/Products.jsx";
// -----------------

// ---- Hooks ----
import { useAlert } from "@/hooks/Alert.jsx";
// ---------------

// ---- Components ----
import { ModalEditProduct } from "@/components/PanelComponents/ModalEditProduct/ModalEditProduct.jsx";
// --------------------

// ---- Shared ----
import { StaffDataView } from "../shared/StaffDataView.jsx";
import { useStaffRows } from "../shared/useStaffRows.js";
// ----------------

// ---- Utils ----
import { formatCurrency } from "@/utils/orderCalculations.js";
import {
  canStaffUse,
  getStaffRestaurantId,
} from "@/utils/staffPanelPermissions.js";
// ---------------

export const StaffProductsPanel = ({ user }) => {
  const { getAllProducts, getAllCategorys } = useProducts();
  const { showAlert, AlertComponent } = useAlert();

  const [selected, setSelected] = useState(null);
  const restaurantId = getStaffRestaurantId(user);
  const allowed = canStaffUse(user, "products");
  const editable = canStaffUse(user, "products", "update");
  const canReadCategories = canStaffUse(user, "categories");

  const load = useCallback(async () => {
    const [products] = await Promise.all([
      getAllProducts(restaurantId),
      ...(canReadCategories ? [getAllCategorys(restaurantId)] : []),
    ]);
    return products;
  }, [getAllProducts, getAllCategorys, restaurantId, canReadCategories]);
  const data = useStaffRows(load, allowed);

  return (
    <StaffDataView
      title="CATÁLOGO DE PRODUCTOS"
      description={
        editable
          ? "Consultá y editá los productos del menú."
          : "Consultá precios y disponibilidad del menú."
      }
      allowed={allowed}
      data={data}
      columns={[
        {
          title: "IMAGEN",
          render: (row) => (
            <Avatar
              variant="rounded"
              src={row.image || undefined}
              alt={row.name}
              sx={{ bgcolor: "background.default", color: "primary.main" }}
            >
              <Fastfood />
            </Avatar>
          ),
        },
        { title: "PRODUCTO", render: (row) => row.name },
        {
          title: "PUNTOS",
          render: (row) =>
            Number(row.redeemPoints) > 0 ? `${row.redeemPoints} puntos` : "-",
        },
        {
          title: "PRECIO",
          render: (row) =>
            Number(row.price) > 0 ? formatCurrency(row.price) : "-",
        },
        {
          title: "ESTADO",
          render: (row) => (
            <Chip
              size="small"
              icon={row.status ? <CheckCircle /> : <Cancel />}
              label={row.status ? "Activado" : "Desactivado"}
              color={row.status ? "success" : "error"}
            />
          ),
        },
        ...(editable
          ? [
              {
                title: "ACCIONES",
                render: (row) => (
                  <Button
                    onClick={() => setSelected(row)}
                    startIcon={<Edit />}
                    sx={{ fontFamily: "fontFamily.primary" }}
                  >
                    Editar producto
                  </Button>
                ),
              },
            ]
          : []),
      ]}
    >
      {selected && editable && (
        <ModalEditProduct
          show
          isEditing
          showProduct={selected}
          showAlert={showAlert}
          handleClose={() => {
            setSelected(null);
            void data.refresh();
          }}
        />
      )}
      {AlertComponent}
    </StaffDataView>
  );
};

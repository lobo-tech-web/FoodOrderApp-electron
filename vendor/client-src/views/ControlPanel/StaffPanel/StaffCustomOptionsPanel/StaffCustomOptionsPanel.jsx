import { useCallback } from "react";

// ---- Material UI ----
import { Stack, Chip } from "@mui/material";
// ---------------------

// ---- Context ----
import { useProducts } from "@/context/Products.jsx";
// -----------------

// ---- Utils ----
import { formatCurrency } from "@/utils/orderCalculations.js";
import {
  canStaffUse,
  getStaffRestaurantId,
} from "@/utils/staffPanelPermissions.js";
// ---------------

// ---- Shared ----
import { StaffDataView } from "../shared/StaffDataView.jsx";
import { useStaffRows } from "../shared/useStaffRows.js";
// ----------------

export const StaffCustomOptionsPanel = ({ user }) => {
  const { getAllCustomOptions } = useProducts();

  const restaurantId = getStaffRestaurantId(user);
  const load = useCallback(
    () => getAllCustomOptions(restaurantId),
    [getAllCustomOptions, restaurantId],
  );

  const allowed = canStaffUse(user, "products");
  const data = useStaffRows(load, allowed);

  return (
    <StaffDataView
      title="PERSONALIZACIÓNES DE PRODUCTOS"
      description="Consultá las opciones y sus costos adicionales."
      allowed={allowed}
      data={data}
      columns={[
        { title: "PERSONALIZACIÓN", render: (row) => row.name },
        {
          title: "TIPO",
          render: (row) =>
            ({
              unique: "Selección única",
              checkbox: "Selección múltiple",
              extra: "Adicionales",
            })[row.type] || row.type,
        },
        {
          title: "OPCIONES",
          render: (row) => (
            <Stack direction="row" useFlexGap flexWrap="wrap" gap={1}>
              {(row.items || []).map((item) => (
                <Chip
                  key={item.id}
                  size="small"
                  color="primary"
                  label={`${item.name}${Number(item.extraCost) > 0 ? ` (+${formatCurrency(item.extraCost)})` : ""}`}
                />
              ))}
            </Stack>
          ),
        },
      ]}
    />
  );
};

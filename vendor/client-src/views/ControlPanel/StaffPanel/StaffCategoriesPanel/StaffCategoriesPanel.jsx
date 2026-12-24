import { useCallback } from "react";

// ---- Context ----
import { useProducts } from "@/context/Products.jsx";
// -----------------

// ---- Utils ----
import {
  canStaffUse,
  getStaffRestaurantId,
} from "@/utils/staffPanelPermissions.js";
// ---------------

// ---- Shared ----
import { StaffDataView } from "../shared/StaffDataView.jsx";
import { useStaffRows } from "../shared/useStaffRows.js";
// ----------------

export const StaffCategoriesPanel = ({ user }) => {
  const { getAllCategorys } = useProducts();
  const restaurantId = getStaffRestaurantId(user);

  const load = useCallback(
    () => getAllCategorys(restaurantId),
    [getAllCategorys, restaurantId],
  );

  const allowed = canStaffUse(user, "categories");
  const data = useStaffRows(load, allowed);

  return (
    <StaffDataView
      title="CATEGORÍAS DEL MENÚ"
      description="Consultá las categorías del local - tu permiso actual es de lectura."
      allowed={allowed}
      data={data}
      columns={[
        { title: "ORDEN PRIORITARIO", render: (row) => row.position ?? "—" },
        { title: "CATEGORIA", render: (row) => row.name },
      ]}
    />
  );
};

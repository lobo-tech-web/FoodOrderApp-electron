import { useState, useCallback } from "react";

// ---- Material UI ----
import { Button } from "@mui/material";
// Icons
import { History } from "@mui/icons-material";
// ---------------------

// ---- Services ----
import { getAllUserPointsService } from "@/services/userPoints.js";
// ------------------

// ---- Components ----
import { ModalUserPointsHistory } from "@/components/PanelComponents/ModalUserPointsHistory/ModalUserPointsHistory.jsx";
// --------------------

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

export const StaffClientsPanel = ({ user }) => {
  const [selected, setSelected] = useState(null);
  const restaurantId = getStaffRestaurantId(user);

  const load = useCallback(
    () => getAllUserPointsService({ restaurantId }),
    [restaurantId],
  );

  const allowed = canStaffUse(user, "clients");
  const data = useStaffRows(load, allowed);

  return (
    <StaffDataView
      title="FIDELIZACIÓN DE CLIENTES"
      description="Consultá los clientes del local, sus puntos y movimientos."
      allowed={allowed}
      data={data}
      columns={[
        {
          title: "CLIENTE",
          render: (row) => row.user?.name || row.name || "Sin nombre",
        },
        {
          title: "CONTACTO",
          render: (row) =>
            row.user?.phone || row.user?.contactPhone || row.user?.email || "—",
        },
        { title: "PUNTOS", render: (row) => row.points },
        {
          title: "MOVIMIENTOS",
          render: (row) => (
            <Button
              startIcon={<History />}
              onClick={() => setSelected(row)}
              sx={{ fontFamily: "fontFamily.primary" }}
            >
              Ver historial
            </Button>
          ),
        },
      ]}
    >
      {selected && (
        <ModalUserPointsHistory
          open
          selectedUserPoints={selected}
          restaurantId={restaurantId}
          onClose={() => setSelected(null)}
        />
      )}
    </StaffDataView>
  );
};

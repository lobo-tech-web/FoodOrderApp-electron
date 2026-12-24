import { useCallback, useState } from "react";

// ---- Material UI ----
import { Button } from "@mui/material";
// ---------------------

// ---- Services ----
import { getRidersByRestaurantServices } from "@/services/riders.js";
import {
  getPendingRiderDeliveriesSummaryService,
  getRiderCashClosuresByRestaurantService,
  getRiderCashClosureByIdService,
} from "@/services/riderCashClosures.js";
// ------------------

// ---- Components ----
import { StaffPendingRiderClosures } from "./StaffPendingRiderClosures.jsx";
import { ModalRiderCashClosureDetail } from "@/components/PanelComponents/ModalRiderCashClosureDetail/ModalRiderCashClosureDetail.jsx";
import { ModalRiderCashClosure } from "@/components/PanelComponents/ModalRiderCashClosure/ModalRiderCashClosure.jsx";
// --------------------

// ---- Hooks ----
import { useAlert } from "@/hooks/Alert.jsx";
// ---------------

// ---- Utils ----
import { formatCurrency } from "@/utils/orderCalculations.js";
import {
  canStaffCloseRiders,
  getStaffRestaurantId,
} from "@/utils/staffPanelPermissions.js";
// ---------------

// ---- Shared ----
import { StaffDataView } from "../shared/StaffDataView.jsx";
import { useStaffRows } from "../shared/useStaffRows.js";
// ----------------

export const StaffRidersPanel = ({ user, view = "riders" }) => {
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const { showAlert, AlertComponent } = useAlert();

  const restaurantId = getStaffRestaurantId(user);
  const allowed =
    user?.role === "staff" &&
    Boolean(restaurantId) &&
    user.staffRole === "manager";
  const canClose = canStaffCloseRiders(user);

  const load = useCallback(async () => {
    if (view === "riders") return getRidersByRestaurantServices(restaurantId);

    if (view === "history") {
      return getRiderCashClosuresByRestaurantService({
        restaurantId,
        status: "CLOSED",
      });
    }

    const response = await getPendingRiderDeliveriesSummaryService({
      restaurantId,
    });

    return (response.rows || []).flatMap((group) =>
      (group.riders || []).map((rider) => ({
        ...rider,
        id: `${group.dateKey}:${rider.riderId}`,
        closureDateKey: group.dateKey,
        closureDateLabel: group.dateLabel,
      })),
    );
  }, [restaurantId, view]);

  const data = useStaffRows(load, allowed);
  const columns =
    view === "riders"
      ? [
          { title: "CADETE", render: (row) => row.name },
          { title: "TELÉFONO", render: (row) => row.phone || "—" },
        ]
      : [
          {
            title: "FECHA",
            render: (row) =>
              row.closureDateKey || row.closedAt?.slice(0, 10) || "—",
          },
          { title: "CADETE", render: (row) => row.rider?.name || "—" },
          {
            title: "EFECTIVO ENTREGADO",
            render: (row) => formatCurrency(row.cashDelivered),
          },
          {
            title: "AL LOCAL",
            render: (row) => formatCurrency(row.expectedCashToAdmin),
          },
          {
            title: "PAGADO AL CADETE",
            render: (row) => formatCurrency(row.riderShouldKeep),
          },
          { title: "ESTADO", render: () => "Cerrado" },
          {
            title: "DETALLE",
            render: (row) => (
              <Button
                disabled={detailLoading}
                onClick={async () => {
                  setDetailLoading(true);
                  try {
                    setDetail(
                      await getRiderCashClosureByIdService({
                        closureId: row.id,
                      }),
                    );
                  } catch (error) {
                    showAlert(
                      error?.message || "No se pudo cargar el cierre",
                      "error",
                    );
                  } finally {
                    setDetailLoading(false);
                  }
                }}
              >
                Ver detalle
              </Button>
            ),
          },
        ];
  return (
    <StaffDataView
      title={
        view === "pending"
          ? "CIERRES PENDIENTES"
          : view === "history"
            ? "HISTORIAL DE CIERRES"
            : "CADETES DEL LOCAL"
      }
      description="Consultá los cadetes y realizá sus liquidaciones diarias con una caja abierta."
      allowed={allowed}
      data={data}
      columns={columns}
      scrollContent={view === "pending"}
      renderContent={
        view === "pending"
          ? (rows) =>
              !data.loading && (
                <StaffPendingRiderClosures
                  rows={rows}
                  canOperate={canClose}
                  onOpenClosure={(rider, mode) => {
                    if (canClose) setSelected({ rider, mode });
                  }}
                />
              )
          : undefined
      }
    >
      {selected && canClose && (
        <ModalRiderCashClosure
          open
          user={user}
          restaurantId={restaurantId}
          rider={selected.rider}
          mode={selected.mode}
          showAlert={showAlert}
          onClose={() => {
            setSelected(null);
            void data.refresh();
          }}
        />
      )}

      {detail && (
        <ModalRiderCashClosureDetail
          open
          closure={detail}
          onClose={() => setDetail(null)}
        />
      )}

      {AlertComponent}
    </StaffDataView>
  );
};

import { useCallback, useState } from "react";

// ---- Material UI ----
import { Button, MenuItem, Stack, TextField } from "@mui/material";
// Icons
import { ReceiptLong } from "@mui/icons-material";
// ---------------------

// ---- DayJS ----
import { DatePicker, LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs from "dayjs";
import "dayjs/locale/es";
// ---------------

// ---- Hooks ----
import { useAlert } from "@/hooks/Alert.jsx";
// ---------------

// ---- Services ----
import { getDailyOrderAuditService } from "@/services/orderAudit.js";
// ------------------

// ---- Components ----
import { ModalOrderAudit } from "@/components/PanelComponents/ModalOrderAudit/ModalOrderAudit.jsx";
// --------------------

// ---- Utils ----
import {
  AUDIT_FILTER_OPTIONS,
  ACTION_SHORT_LABELS,
  getArgentinaToday,
  formatDate,
} from "@/utils/orderAuditUtils.js";
// ---------------

// ---- Shared ----
import { StaffDataView } from "../shared/StaffDataView.jsx";
import { useStaffRows } from "../shared/useStaffRows.js";
// ----------------

export const StaffOrderAuditPanel = ({ user }) => {
  const { showAlert, AlertComponent } = useAlert();
  const [date, setDate] = useState(getArgentinaToday);
  const [filter, setFilter] = useState("ALL");
  const [selected, setSelected] = useState(null);

  const allowed =
    user?.role === "staff" &&
    user.staffRole === "manager" &&
    user.permissions?.orders?.readAudit === true;

  const load = useCallback(async () => {
    const response = await getDailyOrderAuditService({
      date,
      changeType: filter,
    });
    return (response.orders || []).map((row) => ({ ...row, id: row.orderId }));
  }, [date, filter]);

  const data = useStaffRows(load, allowed && Boolean(date));

  return (
    <StaffDataView
      title="AUDITORÍAS DE PEDIDOS"
      description="Revisá las modificaciones realizadas a los pedidos del local."
      allowed={allowed}
      data={data}
      columns={[
        { title: "PEDIDO", render: (row) => `ID #${row.orderId}` },
        { title: "CLIENTE", render: (row) => row.clientName },
        { title: "ESTADO", render: (row) => row.currentStatus },
        {
          title: "CAMBIOS",
          render: (row) =>
            Object.entries(row.actionCounts || {})
              .map(
                ([action, count]) =>
                  `${ACTION_SHORT_LABELS[action] || action}: ${count}`,
              )
              .join(" · "),
        },
        {
          title: "ÚLTIMA MODIFICACIÓN",
          render: (row) => formatDate(row.lastChangedAt),
        },
        {
          title: "DETALLE",
          render: (row) => (
            <Button
              startIcon={<ReceiptLong />}
              onClick={() => setSelected(row.orderId)}
              sx={{ fontFamily: "fontFamily.primary" }}
            >
              Ver detalle
            </Button>
          ),
        },
      ]}
      actions={
        <Stack direction={{ xs: "column", sm: "row" }} gap={1}>
          <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="es">
            <DatePicker
              label="Fecha"
              value={date ? dayjs(date) : null}
              onChange={(value) => {
                if (value?.isValid()) setDate(value.format("YYYY-MM-DD"));
              }}
              slotProps={{ textField: { size: "small", sx: { width: 180 } } }}
            />
          </LocalizationProvider>

          <TextField
            select
            size="small"
            label="Cambio"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            sx={{ minWidth: 160 }}
          >
            {AUDIT_FILTER_OPTIONS.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
      }
    >
      {selected !== null && (
        <ModalOrderAudit
          open
          showAlert={showAlert}
          orderId={selected}
          onClose={() => setSelected(null)}
        />
      )}

      {AlertComponent}
    </StaffDataView>
  );
};

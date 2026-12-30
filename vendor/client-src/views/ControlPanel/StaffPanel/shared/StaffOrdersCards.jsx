import { useEffect, useState } from "react";
// ---- Material UI ----
import {
  Box,
  Button,
  Chip,
  Divider,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
// Icons
import {
  Edit as EditIcon,
  Schedule as ScheduleIcon,
} from "@mui/icons-material";
// ---------------------

// ---- Utils ----
import { formatOrderReference } from "@/utils/orderReference.js";
import { getStatusOption } from "@/utils/components/StatusUtils.jsx";
import {
  getKitchenOrderTiming,
  KITCHEN_OVERDUE_MINUTES,
} from "@/utils/kitchenOrderTiming.js";
import { isTerminalOrderStatus } from "@/utils/orderEditRules.js";
// ---------------

// ---- Helper ----
const formatDate = (date = {}) => {
  const part = (value) => String(value ?? "00").padStart(2, "0");
  const day =
    date.day && date.month && date.year
      ? `${part(date.day)}/${part(date.month)}/${date.year}`
      : "Sin fecha";
  const time =
    date.hour != null ? `${part(date.hour)}:${part(date.minute)}` : "";
  return `${day}${time ? ` · ${time}` : ""}`;
};
// ----------------

export const StaffOrdersCards = ({
  orders,
  onEditStatus,
  canEditStatus,
  isRefreshing,
}) => {
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <Box sx={{ p: { xs: 1, md: 2 } }}>
      {!orders.length ? (
        <Typography
          sx={{ fontFamily: "fontFamily.secondary", textAlign: "center", p: 3 }}
        >
          {isRefreshing
            ? "CARGANDO PEDIDOS..."
            : "NO HAY PEDIDOS CON LOS FILTROS SELECCIONADOS"}
        </Typography>
      ) : (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              md: "repeat(2, minmax(0, 1fr))",
              xl: "repeat(3, minmax(0, 1fr))",
            },
            gap: 2,
            alignItems: "start",
          }}
        >
          {orders.map((order) => {
            const status = getStatusOption(order.status);
            const terminal = isTerminalOrderStatus(order.status);
            const timing = getKitchenOrderTiming(order, now);

            return (
              <Paper
                component="article"
                aria-label={`Pedido ${formatOrderReference(order)}`}
                key={order.id}
                variant="outlined"
                sx={{
                  p: 2,
                  minWidth: 0,
                  bgcolor: "background.paper",
                  borderRadius: 2,
                  borderWidth: 2,
                  borderColor: timing?.isOverdue
                    ? "error.main"
                    : "text.primary",
                  overflowWrap: "anywhere",
                }}
              >
                <Stack spacing={1.5}>
                  <Box
                    sx={{
                      display: "flex",
                      flexWrap: "wrap",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 1,
                    }}
                  >
                    <Typography
                      variant="h6"
                      sx={{
                        color: "primary.main",
                        fontFamily: "fontFamily.primary",
                      }}
                    >
                      PEDIDO {formatOrderReference(order)}
                    </Typography>

                    <Chip
                      size="small"
                      variant="outlined"
                      icon={status?.icon || undefined}
                      label={order.status}
                      sx={{
                        fontFamily: "fontFamily.primary",
                        fontSize: "0.85rem",
                        color: status?.color || "default",
                        borderColor: status?.color || "default",
                      }}
                    />
                  </Box>

                  <Box>
                    <Stack direction="row" spacing={2}>
                      <Typography sx={{ fontFamily: "fontFamily.secondary" }}>
                        Cliente:
                      </Typography>

                      <Typography
                        sx={{
                          fontFamily: "fontFamily.primary",
                          textTransform: "uppercase",
                        }}
                      >
                        {order.clientName || "Sin nombre"}
                      </Typography>
                    </Stack>

                    <Stack direction="row" spacing={2}>
                      <Typography sx={{ fontFamily: "fontFamily.secondary" }}>
                        Tipo de entrega:
                      </Typography>

                      <Typography sx={{ fontFamily: "fontFamily.primary" }}>
                        {order.orderType}
                      </Typography>
                    </Stack>

                    <Stack direction="row" spacing={2}>
                      <Typography sx={{ fontFamily: "fontFamily.secondary" }}>
                        Fecha y Hora:
                      </Typography>

                      <Typography sx={{ fontFamily: "fontFamily.primary" }}>
                        {formatDate(order.orderDate)}
                      </Typography>
                    </Stack>
                  </Box>

                  {timing && (
                    <Box
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 1,
                        color: timing.isOverdue
                          ? "error.main"
                          : "text.secondary",
                      }}
                    >
                      <ScheduleIcon fontSize="small" color="primary" />

                      <Typography
                        variant="body2"
                        sx={{
                          fontFamily: "fontFamily.secondary",
                          fontWeight: timing.isOverdue ? 700 : 400,
                          fontVariantNumeric: "tabular-nums",
                          color: "primary.main",
                        }}
                      >
                        Tiempo de espera: {timing.elapsed}
                      </Typography>

                      {timing.isOverdue && (
                        <Chip
                          size="small"
                          label={`Más de ${KITCHEN_OVERDUE_MINUTES} min`}
                          color="error"
                          variant="contained"
                          sx={{ fontFamily: "fontFamily.secondary" }}
                        />
                      )}
                    </Box>
                  )}

                  {order.comentary?.trim() && (
                    <Box>
                      <Divider sx={{ mb: 1 }} />

                      <Stack direction="column">
                        <Typography
                          variant="body2"
                          sx={{
                            fontFamily: "fontFamily.secondary",
                            whiteSpace: "pre-wrap",
                          }}
                        >
                          Comentario del pedido:
                        </Typography>

                        <Typography
                          variant="body2"
                          sx={{
                            fontFamily: "fontFamily.primary",
                            whiteSpace: "pre-wrap",
                            textTransform: "uppercase",
                          }}
                        >
                          {order.comentary}
                        </Typography>
                      </Stack>
                    </Box>
                  )}

                  <Button
                    variant="contained"
                    color="primary"
                    startIcon={<EditIcon />}
                    onClick={() => onEditStatus(order)}
                    disabled={!canEditStatus || terminal}
                    aria-label={`Cambiar estado del pedido ${formatOrderReference(order)}`}
                    sx={{ fontFamily: "fontFamily.primary" }}
                  >
                    {terminal ? "Pedido cerrado" : "Modificar pedido"}
                  </Button>
                </Stack>
              </Paper>
            );
          })}
        </Box>
      )}
    </Box>
  );
};

// ---- MATERIAL UI ----
import {
  Box,
  Typography,
  TableRow,
  TableCell,
  IconButton,
  Chip,
  Checkbox,
  Tooltip,
  CircularProgress,
} from "@mui/material";
// ICONS
import {
  Edit as EditIcon,
  Phone as PhoneIcon,
  Restaurant as RestaurantIcon,
  Moped as MopedIcon,
  Paid as PaidIcon,
  Schedule as PendingPaymentIcon,
  MoneyOff as UnpaidIcon,
} from "@mui/icons-material";
// ---------------------

// ---- UTILS ----
import { formatCurrency } from "@/utils/orderCalculations.js";
import { getStatusOption } from "@/utils/components/StatusUtils.jsx";
import {
  formatOrderReference,
  getOfflineOrderReference,
  hasProvisionalOrderNumber,
} from "@/utils/orderReference.js";
// ---------------

// ---- STYLES ----
const tableBodyStyle = {
  fontFamily: "fontFamily.secondary",
  fontSize: "0.85rem",
  color: "text.primary",
  textAlign: "center",
  py: 0.875,
  px: 1,
  verticalAlign: "middle",
};
// -----------------

export const OrderInfo = ({
  order,
  globalIndex,
  totalInList,
  handleSelectOrders,
  selectedOrdersCheckbox,
  handleOpenModal,
  disableSelection = false,
  disableEdit = false,
  onEditPaymentMethod,
  disableEditPaymentMethod = false,
  onMarkPaid,
  onCancelPayment,
  canCancelPayment = false,
  disableMarkPaid = false,
  paymentUpdating = false,
}) => {
  const status = getStatusOption(order.status);

  const handleColor = (status) => {
    if (status === "FINALIZADO") return "#4caf50";
    if (status === "CANCELADO") return "#f44336";
    if (status === "EN PREPARACIÓN") return "#2196f3";
    if (status === "LISTO PARA ENTREGAR") return "#ffea00";
    if (status === "EN ENVIO") return "#9c27b0";
    return "#ff9800";
  };

  const formatOrderDate = (orderDate) => {
    if (!orderDate?.day || !orderDate?.month || !orderDate?.year) return "-";
    return `${orderDate.day}/${orderDate.month}/${orderDate.year}`;
  };

  const formatOrderTime = (orderDate) => {
    if (!orderDate?.hour && !orderDate?.minute) return "-";

    const hour = orderDate.hour ?? "00";
    const minute = orderDate.minute ?? "00";
    const second = orderDate.second ?? "00";

    return `${hour}:${minute}:${second}`;
  };

  const isSelected = selectedOrdersCheckbox.some(
    (selectedOrder) => selectedOrder.id === order.id,
  );

  const displayID = formatOrderReference(order, {
    fallback: totalInList - globalIndex,
  });

  const localDisplayID = order.deliveryReference
    ? getOfflineOrderReference(order)
    : null;

  const formatPaidAt = (value) => {
    if (!value) return null;

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return null;
    }

    return new Intl.DateTimeFormat("es-AR", {
      timeZone: "America/Argentina/Buenos_Aires",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(date);
  };

  const paymentStatus = order.isPaid
    ? {
        label: "PAGADO",
        color: "success",
        variant: "filled",
        icon: <PaidIcon />,
      }
    : order.status === "CANCELADO"
      ? {
          label: "NO COBRADO",
          color: "default",
          variant: "outlined",
          icon: <UnpaidIcon />,
        }
      : {
          label: "PENDIENTE",
          color: "warning",
          variant: "outlined",
          icon: <PendingPaymentIcon />,
        };

  return (
    <TableRow
      selected={isSelected}
      sx={{
        "& > .MuiTableCell-root": { py: 0.875, px: 1 },
        "& .MuiTypography-root": { lineHeight: 1.35 },
        transition: "background-color 0.2s ease, box-shadow 0.2s ease",
        bgcolor: isSelected ? "rgba(245, 158, 11, 0.14)" : "transparent",
        boxShadow: isSelected ? "inset 4px 0 0 #f59e0b" : "none",
        "&:hover": {
          bgcolor: isSelected ? "rgba(245, 158, 11, 0.20)" : "action.hover",
        },
        "&.Mui-selected": {
          bgcolor: "rgba(245, 158, 11, 0.14)",
        },
        "&.Mui-selected:hover": {
          bgcolor: "rgba(245, 158, 11, 0.20)",
        },
      }}
    >
      <TableCell padding="checkbox">
        <Checkbox
          disabled={disableSelection}
          checked={isSelected}
          onChange={(event) => handleSelectOrders(event, order, globalIndex)}
          sx={{
            color: "primary.main",
            "&.Mui-checked": {
              color: "primary.main",
            },
          }}
        />
      </TableCell>

      <TableCell sx={tableBodyStyle}>
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            flexWrap: "wrap",
            gap: 0.25,
          }}
        >
          {localDisplayID && (
            <Typography
              variant="caption"
              sx={{
                fontFamily: "fontFamily.secondary",
                fontSize: "0.75rem",
                color: "primary.main",
                fontWeight: 800,
              }}
            >
              Ticket original: {localDisplayID}
            </Typography>
          )}

          <Typography
            variant="subtitle2"
            sx={{
              fontFamily: "fontFamily.terciary",
              fontSize: {
                xs: "0.9rem",
                sm: "1rem",
                md: "1rem",
              },
              color: "text.primary",
              lineHeight: 1,
            }}
          >
            {displayID}
          </Typography>

          {order.deliveryReference && order.dailyOrderNumber && (
            <Typography variant="caption" color="text.secondary">
              Diario #{order.dailyOrderNumber}
            </Typography>
          )}

          {hasProvisionalOrderNumber(order) && (
            <Typography variant="caption" color="warning.main">
              Nº provisorio · sin sincronizar
            </Typography>
          )}

          <Typography
            variant="caption"
            sx={{
              fontFamily: "fontFamily.secondary",
              fontSize: {
                xs: "0.60rem",
                sm: "0.65rem",
                md: "0.70rem",
              },
              color: "text.secondary",
            }}
          >
            ID: {order.id}
          </Typography>

          {order.createdByNameSnapshot && order.clientOfflineOrderNumber && (
            <Typography variant="caption" color="text.primary">
              Creado por: {order.createdByNameSnapshot}
            </Typography>
          )}
        </Box>
      </TableCell>

      <TableCell sx={tableBodyStyle}>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            flexDirection: "column",
            minWidth: 140,
            maxWidth: 200,
            mx: "auto",
          }}
        >
          <Typography
            variant="caption"
            sx={{
              fontFamily: "fontFamily.secondary",
              fontSize: "0.85rem",
              color: "text.primary",
              overflowWrap: "anywhere",
            }}
          >
            {order?.clientName?.toUpperCase() || "SIN NOMBRE"}
          </Typography>

          <Box
            sx={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              flexDirection: "row",
              gap: 0.5,
            }}
          >
            <PhoneIcon sx={{ color: "primary.main", fontSize: "1rem" }} />

            <Typography
              variant="caption"
              sx={{
                fontFamily: "fontFamily.secondary",
                fontSize: "0.85rem",
                color: "text.secondary",
              }}
            >
              {order?.contactPhone || "SIN TELÉFONO"}
            </Typography>
          </Box>
        </Box>
      </TableCell>

      <TableCell sx={tableBodyStyle}>
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            flexWrap: "wrap",
            gap: 0.5,
          }}
        >
          {order.totalRewardPoints > 0 && (
            <Chip
              size="small"
              variant="outlined"
              color="success"
              label={`+${order.totalRewardPoints} pts`}
              sx={{ fontFamily: "fontFamily.secondary" }}
            />
          )}

          {order.totalRedeemPoints > 0 && (
            <Chip
              size="small"
              variant="outlined"
              color="error"
              label={`-${order.totalRedeemPoints} pts`}
              sx={{ fontFamily: "fontFamily.secondary" }}
            />
          )}

          {!order.totalRewardPoints && !order.totalRedeemPoints && "-"}
        </Box>
      </TableCell>

      <TableCell sx={tableBodyStyle}>
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            flexWrap: "nowrap",
            gap: 0.5,
          }}
        >
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              flexShrink: 0,
              gap: 0.25,
            }}
          >
            <Typography
              variant="caption"
              sx={{
                whiteSpace: "nowrap",
                fontFamily: "fontFamily.secondary",
                fontSize: {
                  xs: "0.60rem",
                  sm: "0.65rem",
                  md: "0.80rem",
                },
                color:
                  order.paymentMethod === "SIN ESPECIFICAR"
                    ? "primary.main"
                    : "text.primary",
              }}
            >
              {order.paymentMethod}
            </Typography>

            {!order.isPaid &&
              order.status !== "CANCELADO" &&
              typeof onEditPaymentMethod === "function" && (
                <Tooltip title="Cambiar método de pago" arrow>
                  <Box sx={{ display: "inline-flex", alignItems: "center" }}>
                    <IconButton
                      size="small"
                      aria-label={`Cambiar método de pago del pedido ${displayID}`}
                      disabled={disableEditPaymentMethod || paymentUpdating}
                      onClick={(event) => onEditPaymentMethod(event, order)}
                      sx={{ color: "primary.main", p: 0.25 }}
                    >
                      <EditIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                  </Box>
                </Tooltip>
              )}
          </Box>

          <Tooltip
            arrow
            title={
              order.isPaid
                ? order.paidAt
                  ? `Pagado el ${formatPaidAt(order.paidAt)}`
                  : "Pedido pagado"
                : order.status === "CANCELADO"
                  ? "Pedido cancelado sin cobro registrado"
                  : "Pago pendiente"
            }
          >
            <Chip
              size="small"
              icon={paymentStatus.icon}
              label={paymentStatus.label}
              color={paymentStatus.color}
              variant={paymentStatus.variant}
              sx={{
                height: 22,
                flexShrink: 0,
                fontFamily: "fontFamily.secondary",
                fontWeight: 800,
                fontSize: "0.66rem",
                "& .MuiChip-icon": {
                  fontSize: 15,
                },
              }}
            />
          </Tooltip>
        </Box>
      </TableCell>

      <TableCell sx={tableBodyStyle}>
        <Typography
          variant="caption"
          sx={{
            fontSize: "0.85rem",
            color: "text.primary",
          }}
        >
          {formatCurrency(order.totalAmount)}
        </Typography>
      </TableCell>

      <TableCell sx={tableBodyStyle}>
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            flexWrap: "wrap",
            gap: 0.25,
          }}
        >
          <Typography
            variant="caption"
            sx={{
              fontSize: "0.85rem",
              color: "text.secondary",
              whiteSpace: "nowrap",
            }}
          >
            {formatOrderDate(order?.orderDate)}
          </Typography>

          <Typography
            variant="caption"
            sx={{
              fontSize: "0.85rem",
              color: "text.primary",
              whiteSpace: "nowrap",
            }}
          >
            {formatOrderTime(order?.orderDate)}
          </Typography>
        </Box>
      </TableCell>

      <TableCell sx={tableBodyStyle}>
        {order.orderType === "CONSUMIR EN LOCAL" ? (
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              flexDirection: "column",
              gap: 0.4,
            }}
          >
            <Typography
              variant="caption"
              sx={{ fontSize: "0.85rem", color: "text.primary" }}
            >
              {order.orderType}
            </Typography>

            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 0.5,
              }}
            >
              <RestaurantIcon
                sx={{ color: "primary.main", fontSize: "1rem" }}
              />
              <Typography
                variant="caption"
                sx={{ fontSize: "0.85rem", color: "text.secondary" }}
              >
                Mesa {order.tableid || "-"}
              </Typography>
            </Box>
          </Box>
        ) : order.orderType === "DELIVERY" ? (
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 0.5,
              minWidth: 220,
              maxWidth: 280,
              mx: "auto",
              textAlign: "left",
            }}
          >
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 0.5,
              }}
            >
              <Typography
                variant="caption"
                sx={{ fontSize: "0.85rem", color: "primary.main" }}
              >
                DELIVERY
              </Typography>
            </Box>

            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 0.5,
                px: 0.75,
                borderRadius: 5,
                border: "1px solid",
                borderColor: order?.rider?.name
                  ? "primary.main"
                  : "warning.main",
                bgcolor: "background.paper",
                minWidth: 0,
                maxWidth: "100%",
              }}
            >
              <MopedIcon
                sx={{
                  color: order?.rider?.name ? "primary.main" : "warning.main",
                  fontSize: "0.9rem",
                  flexShrink: 0,
                }}
              />
              <Typography
                variant="caption"
                sx={{
                  fontSize: "0.75rem",
                  color: order?.rider?.name ? "text.primary" : "warning.main",
                  fontFamily: "fontFamily.secondary",
                  fontWeight: 800,
                  overflowWrap: "anywhere",
                }}
              >
                {order?.rider?.name
                  ? order.rider.name.toUpperCase()
                  : "SIN RIDER"}
              </Typography>
            </Box>

            <Typography
              sx={{
                fontFamily: "fontFamily.secondary",
                fontSize: "0.80rem",
                fontWeight: 500,
                color: "text.primary",
                overflowWrap: "anywhere",
              }}
            >
              {order.deliveryAddress?.trim().toUpperCase() || "SIN DIRECCIÓN"}
            </Typography>
          </Box>
        ) : (
          <Typography
            variant="caption"
            sx={{
              fontSize: "0.85rem",
              color: "text.primary",
            }}
          >
            {order.orderType}
          </Typography>
        )}
      </TableCell>

      {status && (
        <TableCell align="center">
          <Chip
            size="small"
            variant="outlined"
            icon={status?.icon || undefined}
            label={status?.value || "SIN ESTADO"}
            sx={{
              fontFamily: "fontFamily.primary",
              fontSize: "0.85rem",
              color: handleColor(order.status),
              borderColor: handleColor(order.status),
              "&& .MuiSvgIcon-root": {
                color: handleColor(order.status),
              },
            }}
          />
        </TableCell>
      )}

      <TableCell align="center">
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 0.6,
          }}
        >
          {!order.isPaid &&
            order.status !== "CANCELADO" &&
            typeof onMarkPaid === "function" && (
              <Tooltip
                title={
                  disableMarkPaid
                    ? "No tenés permisos para registrar el pago"
                    : "Marcar pedido como pagado"
                }
                arrow
              >
                <Box>
                  <IconButton
                    disabled={disableMarkPaid || paymentUpdating}
                    onClick={() => onMarkPaid(order, displayID)}
                    size="small"
                    sx={{
                      width: 30,
                      height: 30,
                      color: "success.main",
                      border: "1px solid",
                      borderColor: "success.main",
                      transition: "all 0.2s ease",
                      "&:hover": {
                        bgcolor: "rgba(76, 175, 80, 0.10)",
                        transform: "translateY(-1px)",
                      },
                      "&.Mui-disabled": { borderColor: "action.disabled" },
                    }}
                  >
                    {paymentUpdating ? (
                      <CircularProgress size={15} color="inherit" />
                    ) : (
                      <PaidIcon fontSize="small" />
                    )}
                  </IconButton>
                </Box>
              </Tooltip>
            )}

          {order.isPaid &&
            canCancelPayment &&
            typeof onCancelPayment === "function" && (
              <Tooltip title="Cancelar pago y dejar pendiente" arrow>
                <Box>
                  <IconButton
                    disabled={paymentUpdating}
                    onClick={() => onCancelPayment(order, displayID)}
                    size="small"
                    sx={{
                      width: 30,
                      height: 30,
                      color: "error.main",
                      border: "1px solid",
                      borderColor: "error.main",
                      transition: "all 0.2s ease",
                      "&:hover": {
                        bgcolor: "rgba(244, 67, 54, 0.10)",
                        transform: "translateY(-1px)",
                      },
                      "&.Mui-disabled": { borderColor: "action.disabled" },
                    }}
                  >
                    {paymentUpdating ? (
                      <CircularProgress size={15} color="inherit" />
                    ) : (
                      <UnpaidIcon fontSize="small" />
                    )}
                  </IconButton>
                </Box>
              </Tooltip>
            )}

          <Tooltip title="Editar pedido" arrow>
            <Box>
              <IconButton
                disabled={disableEdit}
                onClick={() => handleOpenModal(order, displayID)}
                size="small"
                sx={{
                  width: 30,
                  height: 30,
                  color: "primary.main",
                }}
              >
                <EditIcon fontSize="small" />
              </IconButton>
            </Box>
          </Tooltip>
        </Box>
      </TableCell>
    </TableRow>
  );
};

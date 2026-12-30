import { useEffect, useRef, useState } from "react";

// ---- Material UI ----
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Skeleton,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
// Icons
import {
  Fastfood as FastfoodIcon,
  Restaurant as RestaurantIcon,
  Close as CloseIcon,
  Save as SaveIcon,
} from "@mui/icons-material";
// ---------------------

// ---- Context ----
import { useOrders } from "@/context/Orders.jsx";
// -----------------

// ---- Utils ----
import {
  getAllowedOrderStatuses,
  getOrderEditCapabilities,
} from "@/utils/orderEditRules.js";
import { formatOrderReference } from "@/utils/orderReference.js";
import { getStatusOption } from "@/utils/components/StatusUtils.jsx";
// ---------------

// ---- Helpers ----
const message = (failure) =>
  typeof failure === "string"
    ? failure
    : failure?.message || "No se pudo completar la operación";

const formatDate = (date = {}) => {
  const part = (value) => String(value ?? "00").padStart(2, "0");
  const day =
    date.day && date.month && date.year
      ? `${part(date.day)}/${part(date.month)}/${date.year}`
      : "Sin fecha";
  return `${day}${date.hour != null ? ` · ${part(date.hour)}:${part(date.minute)}` : ""}`;
};
// -----------------

export const ModalKitchenOrderStatus = ({
  open,
  order,
  user,
  cashSession,
  cashRegisterId,
  onClose,
  onOrderUpdated,
  showAlert,
}) => {
  const { getOrderById, updateOrder } = useOrders();

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submitting = useRef(false);
  const orderId = order?.id;

  useEffect(() => {
    let active = true;
    setDetail(null);
    setError("");
    setLoadError("");
    setStatus("");
    if (!open || !orderId) return;
    setLoading(true);
    (async () => {
      try {
        const fullOrder = await getOrderById(orderId);
        if (!active) return;
        if (!fullOrder || String(fullOrder.id) !== String(orderId))
          throw new Error("El detalle recibido no corresponde al pedido");
        setDetail(fullOrder);
        setStatus(fullOrder.status);
      } catch (failure) {
        if (active) setLoadError(message(failure));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [open, orderId, getOrderById, attempt]);

  const loaded = detail && String(detail.id) === String(orderId);
  const capabilities = getOrderEditCapabilities({
    originalStatus: detail?.status,
    user,
    cashSession,
  });

  const canUpdate = Boolean(
    loaded &&
    !loading &&
    !loadError &&
    user?.role === "staff" &&
    user.staffRole === "kitchen" &&
    capabilities.canUpdateStatus &&
    cashRegisterId &&
    String(cashSession?.cashRegisterId) === String(cashRegisterId),
  );

  const statuses = getAllowedOrderStatuses({
    originalStatus: detail?.status,
    canCancel: false,
    user,
  }).filter(Boolean);

  const handleSave = async () => {
    if (
      submitting.current ||
      !canUpdate ||
      status === detail.status ||
      !statuses.includes(status)
    )
      return;
    submitting.current = true;
    setSaving(true);
    setError("");

    try {
      // El detalle solo se consulta: cocina nunca envía productos, comentarios o importes.
      await updateOrder(detail.id, { status, cashRegisterId });
      showAlert?.("Estado del pedido actualizado", "success");
      await onOrderUpdated?.();
      onClose();
    } catch (failure) {
      setError(message(failure));
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open && Boolean(order)}
      onClose={() => {
        if (!submitting.current) onClose();
      }}
      fullWidth
      maxWidth="md"
      scroll="paper"
      PaperProps={{
        sx: {
          height: "min(880px, calc(100dvh - 32px))",
          maxHeight: "calc(100dvh - 32px)",
          m: 2,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        },
      }}
      aria-labelledby="staff-order-status-title"
    >
      <DialogTitle
        id="staff-order-status-title"
        sx={{ bgcolor: "background.main" }}
      >
        <Stack direction="row" alignItems="center" spacing={2}>
          <Typography
            sx={{ fontFamily: "fontFamily.primary", fontSize: "1.4rem" }}
          >
            PEDIDO {formatOrderReference(detail || order || {})}
          </Typography>

          {loaded && !loading && !loadError && (
            <Typography
              sx={{ fontFamily: "fontFamily.primary", fontSize: "1.4rem" }}
            >
              ID: {detail?.id}
            </Typography>
          )}
        </Stack>
      </DialogTitle>

      <DialogContent
        dividers
        sx={{
          bgcolor: "background.default",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          minHeight: 0,
        }}
      >
        {loading && (
          <Box role="status" aria-label="Cargando detalle del pedido">
            <Skeleton height={40} />
            <Skeleton height={100} />
            <Skeleton height={120} />
          </Box>
        )}

        {loadError && (
          <Alert
            severity="error"
            action={
              <Button
                color="inherit"
                onClick={() => setAttempt((value) => value + 1)}
              >
                Reintentar
              </Button>
            }
          >
            {loadError}
          </Alert>
        )}

        {loaded && !loading && !loadError && (
          <Stack
            spacing={2}
            sx={{ overflowWrap: "anywhere", minHeight: 0, flex: 1 }}
          >
            <Stack
              direction="row"
              display="flex"
              justifyContent="space-between"
              sx={{ flexShrink: 0, flexWrap: "wrap", gap: 1 }}
            >
              <Stack direction="row" spacing={1}>
                <Typography sx={{ fontFamily: "fontFamily.secondary" }}>
                  Cliente:
                </Typography>

                <Typography
                  sx={{
                    fontFamily: "fontFamily.primary",
                    textTransform: "uppercase",
                  }}
                >
                  {detail.clientName || "Sin nombre"}
                </Typography>
              </Stack>

              <Stack direction="row" spacing={1}>
                <Typography sx={{ fontFamily: "fontFamily.secondary" }}>
                  Tipo de entrega:
                </Typography>

                <Typography
                  sx={{
                    fontFamily: "fontFamily.primary",
                    textTransform: "uppercase",
                  }}
                >
                  {detail.orderType}
                </Typography>
              </Stack>

              <Stack direction="row" spacing={1} alignItems="center">
                <Typography sx={{ fontFamily: "fontFamily.secondary" }}>
                  Fecha y Hora:
                </Typography>

                <Typography
                  sx={{
                    fontFamily: "fontFamily.primary",
                    textTransform: "uppercase",
                  }}
                >
                  {formatDate(detail.orderDate)}
                </Typography>
              </Stack>
            </Stack>

            <Divider sx={{ borderColor: "primary.main" }} />

            <Box
              role="region"
              aria-label="Productos del pedido"
              tabIndex={0}
              sx={{
                flex: 1,
                minHeight: 0,
                overflowY: "auto",
                pr: 1,
                scrollbarGutter: "stable",
              }}
            >
              <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
                <FastfoodIcon color="primary" />

                <Typography
                  sx={{
                    fontFamily: "fontFamily.primary",
                    fontSize: "1.2rem",
                  }}
                >
                  PRODUCTOS DEL PEDIDO
                </Typography>
              </Stack>

              {!detail.cartItems?.length && (
                <Typography sx={{ fontFamily: "fontFamily.secondary" }}>
                  Sin productos detallados
                </Typography>
              )}

              <Stack spacing={1}>
                {(Array.isArray(detail.cartItems) ? detail.cartItems : []).map(
                  (item, index) => (
                    <Box
                      key={`${item.productId || item.id || "item"}-${index}`}
                      sx={{
                        bgcolor: "background.main",
                        p: 1.5,
                        border: "1px solid",
                        borderColor: "divider",
                        borderRadius: 2,
                      }}
                    >
                      <Stack direction="row" spacing={1}>
                        <RestaurantIcon color="primary" />

                        <Typography
                          sx={{
                            fontFamily: "fontFamily.primary",
                            textTransform: "uppercase",
                          }}
                        >
                          {item.quantity ?? 1} × {item.name}
                        </Typography>
                      </Stack>

                      {!!item.customOptions?.length && (
                        <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>
                          {item.customOptions.map((option, optionIndex) => (
                            <Typography
                              component="li"
                              variant="body2"
                              key={optionIndex}
                              sx={{ fontFamily: "fontFamily.secondary", ml: 1 }}
                            >
                              {option.quantity ?? option.qty ?? 1} ×{" "}
                              {option.name ||
                                option.title ||
                                option.label ||
                                "Opción"}
                            </Typography>
                          ))}
                        </Box>
                      )}

                      {item.productComment?.trim() && (
                        <Box
                          sx={{
                            mt: 1,
                            p: 1,
                            bgcolor: "background.default",
                            borderLeft: "3px solid",
                            borderColor: "primary.main",
                            borderRadius: 1,
                          }}
                        >
                          <Stack>
                            <Typography
                              sx={{
                                fontFamily: "fontFamily.primary",
                                fontSize: "0.85rem",
                                whiteSpace: "pre-wrap",
                                textDecorationLine: "underline",
                                color: "primary.main",
                              }}
                            >
                              NOTA DEL PRODUCTO
                            </Typography>

                            <Typography
                              sx={{
                                fontFamily: "fontFamily.secondary",
                                fontSize: "0.80rem",
                                textTransform: "uppercase",
                                whiteSpace: "pre-wrap",
                              }}
                            >
                              {item.productComment}
                            </Typography>
                          </Stack>
                        </Box>
                      )}
                    </Box>
                  ),
                )}
              </Stack>
              {detail.comentary?.trim() && (
                <Stack direction="row" spacing={1}>
                  <Typography
                    sx={{
                      fontFamily: "fontFamily.secondary",
                      whiteSpace: "pre-wrap",
                    }}
                  >
                    Comentario del pedido:
                  </Typography>

                  <Typography
                    sx={{
                      fontFamily: "fontFamily.primary",
                      textTransform: "uppercase",
                      whiteSpace: "pre-wrap",
                    }}
                  >
                    {detail.comentary}
                  </Typography>
                </Stack>
              )}
            </Box>

            <Divider sx={{ borderColor: "primary.main" }} />
          </Stack>
        )}
      </DialogContent>

      {loaded && !loading && !loadError && (
        <Box
          sx={{ px: 3, py: 1.5, bgcolor: "background.paper", flexShrink: 0 }}
        >
          {error && <Alert severity="error">{error}</Alert>}

          {!canUpdate && (
            <Alert severity="warning">
              Necesitás permiso para cambiar el estado y una caja abierta. Los
              pedidos cerrados no pueden modificarse.
            </Alert>
          )}

          <Typography
            sx={{
              fontFamily: "fontFamily.primary",
              textAlign: "center",
              mb: 1,
            }}
          >
            ESTADO DEL PEDIDO
          </Typography>

          <ToggleButtonGroup
            exclusive
            value={status}
            onChange={(_, value) => {
              if (value) setStatus(value);
            }}
            disabled={saving || !canUpdate}
            aria-label="Estado del pedido"
            color="primary"
            sx={{
              display: "flex",
              flexWrap: "wrap",
              gap: 1,
              "& .MuiToggleButtonGroup-grouped": {
                border: "1px solid",
                borderColor: "text.primary",
                borderRadius: "8px !important",
                m: "0 !important",
                flex: "1 1 180px",
                gap: 1,
              },
            }}
          >
            {statuses.map((value) => {
              const option = getStatusOption(value);
              const selectedColor = option?.color || "primary.main";
              return (
                <ToggleButton
                  key={value}
                  value={value}
                  sx={{
                    fontFamily: "fontFamily.primary",
                    color: "text.disabled",
                    bgcolor: "background.default",
                    "&& .MuiSvgIcon-root": {
                      color: "text.disabled",
                    },
                    "&&.Mui-selected, &&.Mui-selected:hover": {
                      bgcolor: selectedColor,
                      color: "#000",
                      borderColor: selectedColor,
                      "& .MuiSvgIcon-root": { color: "#000" },
                    },
                  }}
                >
                  {option?.icon}
                  {value}
                </ToggleButton>
              );
            })}
          </ToggleButtonGroup>
        </Box>
      )}

      <DialogActions>
        <Button
          startIcon={<CloseIcon />}
          color="secondary"
          variant="contained"
          disabled={saving}
          onClick={onClose}
          sx={{ fontFamily: "fontFamily.primary" }}
        >
          Cerrar
        </Button>

        <Button
          startIcon={<SaveIcon />}
          variant="contained"
          disabled={saving || !canUpdate || status === detail?.status}
          onClick={handleSave}
          sx={{ fontFamily: "fontFamily.primary" }}
        >
          {saving ? "Guardando..." : "Guardar cambios"}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

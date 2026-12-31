import { useCallback, useEffect, useMemo, useState } from "react";

// ---- Material UI ----
import { Alert, Button, Box, Chip, Paper, Typography } from "@mui/material";
// Icons
import {
  Restaurant as RestaurantIcon,
  CheckCircleOutline as ReadyIcon,
} from "@mui/icons-material";
// ---------------------

// ---- Utils ----
import { formatOrderReference } from "@/utils/orderReference.js";
import { useOrders } from "@/context/Orders.jsx";
import { useUser } from "@/context/Users.jsx";
import { useOrderRealtime } from "@/hooks/useOrderRealtime.js";
import { useOrderPanelData } from "@/hooks/useOrderPanelData.js";
import { getDateNowDayjs } from "@/utils/clientWorking.js";
import { hasOrderPermission, ORDER_STATUS } from "@/utils/orderEditRules.js";
// ---------------

const DISPLAY_ORDER_TYPES = [
  "RETIRO EN LOCAL",
  "ESPERA EN LOCAL",
  "PARA LLEVAR",
  "CONSUMIR EN LOCAL",
];

const OrderColumn = ({ title, icon, color, orders, emptyText }) => (
  <Paper
    component="section"
    aria-label={title}
    elevation={0}
    sx={{
      display: "flex",
      flexDirection: "column",
      minWidth: 0,
      minHeight: 0,
      p: { xs: 1.5, md: 3 },
      bgcolor: "background.paper",
      border: "1px solid",
      borderColor: color,
      borderRadius: 3,
    }}
  >
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexWrap: "wrap",
        gap: 1,
        mb: 3,
        color,
      }}
    >
      {icon}
      <Typography
        component="h2"
        sx={{
          fontFamily: "fontFamily.primary",
          fontSize: { xs: 18, md: 30 },
          textAlign: "center",
        }}
      >
        {title}
      </Typography>

      <Chip
        label={orders.length}
        variant="outlined"
        sx={{ color, borderColor: color }}
      />
    </Box>

    <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
      {orders.length === 0 ? (
        <Typography
          sx={{
            mt: 4,
            textAlign: "center",
            color: "text.secondary",
            fontFamily: "fontFamily.secondary",
          }}
        >
          {emptyText}
        </Typography>
      ) : (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "repeat(2, minmax(0, 1fr))",
              md: "repeat(3, minmax(0, 1fr))",
            },
            gap: { xs: 1, md: 2 },
          }}
        >
          {orders.map((order) => (
            <Paper
              key={order.id}
              elevation={0}
              sx={{
                p: { xs: 1.5, md: 2 },
                textAlign: "center",
                bgcolor: "background.main",
                border: "1px solid",
                borderColor: color,
                borderRadius: 2,
              }}
            >
              <Typography
                sx={{
                  fontFamily: "fontFamily.primary",
                  fontSize: { xs: 32, md: 64 },
                  lineHeight: 1.2,
                  color,
                  overflowWrap: "anywhere",
                }}
              >
                {formatOrderReference(order)}
              </Typography>
            </Paper>
          ))}
        </Box>
      )}
    </Box>
  </Paper>
);

export const OrderStatusDisplay = ({ orders, logoUrl = "" }) => {
  const { userState } = useUser();
  const { filterOrderByDate } = useOrders();

  const [logoFailed, setLogoFailed] = useState(false);
  useEffect(() => setLogoFailed(false), [logoUrl]);

  const user = userState?.user;
  const restaurantId =
    orders === undefined && hasOrderPermission(user, "read")
      ? user?.role === "staff"
        ? user.restaurantId
        : user?.id
      : null;

  const [error, setError] = useState("");
  const [, setTick] = useState(0);

  // Cambia la consulta al comenzar un nuevo día sin necesitar recargar la pantalla.
  useEffect(() => {
    const timer = setInterval(() => setTick((value) => value + 1), 30000);
    return () => clearInterval(timer);
  }, []);

  const { day, month, year } = getDateNowDayjs();
  const date = `${year}-${month}-${day}`;

  const query = useMemo(
    () => ({ restaurantId, mode: "date", period: "day", date }),
    [restaurantId, date],
  );

  const { notificationVersion, acknowledgeUpdates } = useOrderRealtime({
    restaurantId,
  });

  const loadOrders = useCallback(
    async (requested) => {
      const [year, month, day] = requested.date.split("-");
      const result = await filterOrderByDate(
        day,
        month,
        year,
        requested.restaurantId,
        { updateState: false },
      );
      setError("");
      return result;
    },
    [filterOrderByDate],
  );
  const loadRiders = useCallback(() => Promise.resolve([]), []);
  const onError = useCallback(
    (failure) => setError(failure?.message || String(failure)),
    [],
  );
  const { orders: liveOrders, refresh } = useOrderPanelData({
    query,
    loadOrders,
    loadRiders,
    onError,
    onSnapshot: acknowledgeUpdates,
  });
  useEffect(() => {
    if (notificationVersion > 0) refresh({ automatic: true });
  }, [notificationVersion, refresh]);

  const visibleOrders = (orders ?? liveOrders).filter((order) =>
    DISPLAY_ORDER_TYPES.includes(order.orderType),
  );
  const preparingOrders = visibleOrders.filter(
    (order) => order.status === ORDER_STATUS.PREPARING,
  );
  const readyOrders = visibleOrders.filter(
    (order) => order.status === ORDER_STATUS.READY,
  );

  return (
    <Box
      sx={{
        height: "100dvh",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        gap: 2,
        p: { xs: 1.5, md: 3 },
        bgcolor: "background.main",
      }}
    >
      <Box sx={{ textAlign: "center" }}>
        {logoUrl && !logoFailed ? (
          <Box
            component="img"
            src={logoUrl}
            alt="Logo del local"
            onError={() => setLogoFailed(true)}
            sx={{
              display: "block",
              mx: "auto",
              maxWidth: "min(70vw, 420px)",
              height: { xs: 64, md: 90 },
              objectFit: "contain",
            }}
          />
        ) : (
          <Typography
            component="h1"
            sx={{
              fontFamily: "fontFamily.primary",
              fontSize: { xs: 24, md: 36 },
              color: "text.primary",
            }}
          >
            PANTALLA DE PEDIDOS
          </Typography>
        )}

        <Typography
          sx={{
            fontFamily: "fontFamily.secondary",
            color: "text.secondary",
          }}
        >
          Consultá el número de tu pedido
        </Typography>
      </Box>

      {error && (
        <Alert severity="warning">
          No se pudieron actualizar los pedidos. {error}
          <Button onClick={() => refresh()}>Reintentar</Button>
        </Alert>
      )}

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          gap: { xs: 1.5, md: 3 },
          flex: 1,
          minHeight: 0,
        }}
      >
        <OrderColumn
          title="EN PREPARACIÓN"
          icon={<RestaurantIcon fontSize="large" />}
          color="info.main"
          orders={preparingOrders}
          emptyText="Sin pedidos en preparación"
        />

        <OrderColumn
          title="LISTO PARA RETIRAR"
          icon={<ReadyIcon fontSize="large" />}
          color="success.main"
          orders={readyOrders}
          emptyText="Los pedidos listos aparecerán aquí"
        />
      </Box>

      <Typography
        sx={{
          textAlign: "center",
          fontFamily: "fontFamily.secondary",
          color: "text.secondary",
        }}
      >
        Cuando aparezca tu número en Listo para retirar, acercate al mostrador.
      </Typography>
    </Box>
  );
};

import { useEffect, useState } from "react";

// ---- Material UI ----
import { Box, Chip, Paper, Typography } from "@mui/material";
// Icons
import {
  Restaurant as RestaurantIcon,
  CheckCircleOutline as ReadyIcon,
} from "@mui/icons-material";
// ---------------------

// ---- Utils ----
import { getOrderDisplayNumber } from "@/utils/orderReference.js";
// ---------------

const DEMO_ORDERS = [
  {
    id: "demo-1",
    dailyOrderNumber: 154,
    orderType: "CONSUMIR EN LOCAL",
    preparationStatus: "PREPARING",
  },
  {
    id: "demo-2",
    dailyOrderNumber: 155,
    orderType: "CONSUMIR EN LOCAL",
    preparationStatus: "PREPARING",
  },
  {
    id: "demo-3",
    dailyOrderNumber: 152,
    orderType: "CONSUMIR EN LOCAL",
    preparationStatus: "READY",
    readyAt: new Date().toISOString(),
  },
  {
    id: "demo-4",
    dailyOrderNumber: 153,
    orderType: "CONSUMIR EN LOCAL",
    preparationStatus: "READY",
    readyAt: new Date().toISOString(),
  },
];

const DISPLAY_ORDER_TYPES = ["CONSUMIR EN LOCAL"];

const OrderColumn = ({ title, icon, color, orders, emptyText }) => (
  <Paper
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
                bgcolor: "background.default",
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
                {getOrderDisplayNumber(order)}
              </Typography>
            </Paper>
          ))}
        </Box>
      )}
    </Box>
  </Paper>
);

export const OrderStatusDisplay = ({
  orders = DEMO_ORDERS,
  businessName = "Tu local",
  readyVisibilityMinutes = 10,
}) => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  const visibleOrders = orders.filter(
    (order) =>
      DISPLAY_ORDER_TYPES.includes(order.orderType) &&
      order.status !== "CANCELADO",
  );

  const preparingOrders = visibleOrders.filter(
    (order) => order.preparationStatus === "PREPARING",
  );

  const readyOrders = visibleOrders.filter((order) => {
    if (order.preparationStatus !== "READY") return false;

    const readyTime = Date.parse(order.readyAt);
    const visibilityMs = readyVisibilityMinutes * 60_000;

    // Conserva visibles los pedidos cuyo horario todavía no está disponible.
    return !Number.isFinite(readyTime) || now - readyTime < visibilityMs;
  });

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
        <Typography
          component="h1"
          sx={{
            fontFamily: "fontFamily.primary",
            fontSize: { xs: 24, md: 36 },
            color: "text.primary",
          }}
        >
          {businessName}
        </Typography>

        <Typography
          sx={{
            fontFamily: "fontFamily.secondary",
            color: "text.secondary",
          }}
        >
          Consultá el número de tu pedido
        </Typography>
      </Box>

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
          icon={<RestaurantIcon />}
          color="warning.main"
          orders={preparingOrders}
          emptyText="Sin pedidos en preparación"
        />

        <OrderColumn
          title="LISTOS PARA RETIRAR"
          icon={<ReadyIcon />}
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
        Cuando aparezca tu número en Listos para retirar, acercate al mostrador.
      </Typography>
    </Box>
  );
};

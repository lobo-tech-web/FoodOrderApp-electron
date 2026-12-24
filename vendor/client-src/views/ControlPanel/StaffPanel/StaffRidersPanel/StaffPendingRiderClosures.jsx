import { useMemo, useState } from "react";

// ---- Material UI ----
import {
  Alert,
  Box,
  Chip,
  Paper,
  Stack,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";
// Icons
import {
  CalendarToday,
  Payments,
  PriceCheck,
  Moped,
} from "@mui/icons-material";
// ---------------------

// ---- Components ----
import { PendingRiderClosureCard } from "@/components/PanelComponents/PendingRiderClosureCard/PendingRiderClosureCard.jsx";
// --------------------

// ---- Utils ----
import { formatCurrency } from "@/utils/orderCalculations.js";
// ---------------

const sum = (rows, key) =>
  rows.reduce((total, row) => total + (Number(row[key]) || 0), 0);

export const StaffPendingRiderClosures = ({
  rows,
  canOperate,
  onOpenClosure,
}) => {
  const [dateKey, setDateKey] = useState("");
  const [riderId, setRiderId] = useState("");

  const groups = useMemo(() => {
    const dates = new Map();
    for (const row of rows) {
      if (!dates.has(row.closureDateKey)) {
        dates.set(row.closureDateKey, {
          dateKey: row.closureDateKey,
          dateLabel: row.closureDateLabel || row.closureDateKey,
          riders: [],
        });
      }
      dates.get(row.closureDateKey).riders.push(row);
    }
    return [...dates.values()];
  }, [rows]);

  const group = groups.find((item) => item.dateKey === dateKey) || groups[0];
  const rider =
    group?.riders.find((item) => item.riderId === riderId) || group?.riders[0];

  const metrics = [
    {
      label: "Fechas pendientes",
      value: groups.length,
      icon: <CalendarToday />,
    },
    { label: "Viajes pendientes", value: sum(rows, "trips"), icon: <Moped /> },
    {
      label: "Efectivo pendiente",
      value: formatCurrency(sum(rows, "cashCollected")),
      icon: <Payments />,
    },
    {
      label: "A pagar cadetes",
      value: formatCurrency(sum(rows, "deliveryFeeTotal")),
      icon: <PriceCheck />,
    },
  ];

  return (
    <Stack spacing={2}>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            sm: "repeat(2, minmax(0, 1fr))",
            lg: "repeat(4, minmax(0, 1fr))",
          },
          gap: 1.5,
        }}
      >
        {metrics.map((metric) => (
          <Paper
            key={metric.label}
            variant="outlined"
            sx={{
              p: 2,
              minWidth: 0,
              border: "1px solid",
              borderColor: "primary.main",
            }}
          >
            <Stack
              direction="row"
              gap={1}
              alignItems="center"
              sx={{ color: "primary.main" }}
            >
              {metric.icon}

              <Typography
                variant="body2"
                sx={{
                  fontFamily: "fontFamily.secondary",
                  color: "text.primary",
                }}
              >
                {metric.label}
              </Typography>
            </Stack>

            <Typography
              sx={{
                ml: 1,
                fontFamily: "fontFamily.primary",
                fontSize: "1.3rem",
                overflowWrap: "anywhere",
              }}
            >
              {metric.value}
            </Typography>
          </Paper>
        ))}
      </Box>

      {!canOperate && (
        <Alert severity="info">
          Para modificar y cerrar turnos necesitás permisos de cobro y
          movimientos de caja.
        </Alert>
      )}

      {!group ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: "center" }}>
          No hay cierres pendientes
        </Paper>
      ) : (
        <Paper variant="outlined" sx={{ overflow: "hidden", borderRadius: 3 }}>
          <Box
            sx={{
              p: 2,
              bgcolor: "background.main",
              borderBottom: 1,
              borderColor: "divider",
            }}
          >
            <Stack direction="row" alignItems="center">
              <Box
                sx={{
                  width: 34,
                  height: 34,
                  borderRadius: 2,
                  display: "grid",
                  placeItems: "center",
                  bgcolor: "rgba(245, 166, 35, 0.10)",
                  border: "1px solid",
                  borderColor: "primary.main",
                  color: "primary.main",
                  flexShrink: 0,
                }}
              >
                <CalendarToday />
              </Box>

              <Typography
                sx={{
                  px: 1,
                  mb: 0.8,
                  fontFamily: "fontFamily.primary",
                  color: "text.primary",
                  fontSize: "1rem",
                }}
              >
                FECHAS DE CIERRES
              </Typography>
            </Stack>

            <Tabs
              aria-label="Fechas de cierres"
              value={group.dateKey}
              variant="scrollable"
              scrollButtons="auto"
              allowScrollButtonsMobile
              onChange={(_event, value) => {
                setDateKey(value);
                setRiderId("");
              }}
              sx={{
                minHeight: 50,
                "& .MuiTab-root": {
                  minHeight: 50,
                  textTransform: "none",
                  fontFamily: "fontFamily.primary",
                  color: "text.secondary",
                },
                "& .Mui-selected": {
                  color: "primary.main !important",
                },
              }}
            >
              {groups.map((item) => (
                <Tab
                  key={item.dateKey}
                  value={item.dateKey}
                  icon={<CalendarToday fontSize="small" />}
                  iconPosition="start"
                  label={
                    <Stack direction="row" gap={1} alignItems="center">
                      <Typography
                        component="span"
                        sx={{
                          fontFamily: "fontFamily.primary",
                          fontSize: "0.85rem",
                        }}
                      >
                        {item.dateLabel}
                      </Typography>

                      <Chip
                        size="small"
                        color="primary"
                        label={sum(item.riders, "trips")}
                        sx={{ height: 21, fontFamily: "fontFamily.primary" }}
                      />
                    </Stack>
                  }
                />
              ))}
            </Tabs>
          </Box>

          {/* RESUMEN DE FECHA */}
          <Box
            sx={{
              px: { xs: 2, sm: 2.5 },
              py: 1.5,
              bgcolor: "background.default",
              borderBottom: "1px solid",
              borderColor: "divider",
            }}
          >
            <Stack
              direction={{ xs: "column", sm: "row" }}
              gap={2}
              alignItems={{
                xs: "flex-start",
                sm: "center",
              }}
            >
              <Typography
                sx={{
                  fontFamily: "fontFamily.primary",
                  color: "text.primary",
                }}
              >
                {group.dateLabel}
              </Typography>

              <Typography
                sx={{
                  fontFamily: "fontFamily.secondary",
                  color: "primary.main",
                  fontSize: "0.82rem",
                }}
              >
                {group.riders.length} cadete/s
              </Typography>

              <Typography
                sx={{
                  fontFamily: "fontFamily.secondary",
                  color: "primary.main",
                  fontSize: "0.82rem",
                }}
              >
                {sum(group.riders, "trips")} viaje/s
              </Typography>

              <Typography
                sx={{
                  fontFamily: "fontFamily.secondary",
                  color: "success.main",
                  fontSize: "0.82rem",
                }}
              >
                Efectivo: {formatCurrency(sum(group.riders, "cashCollected"))}
              </Typography>
            </Stack>
          </Box>

          <Box
            sx={{
              px: { xs: 1, sm: 2 },
              pt: 1.5,
              bgcolor: "background.main",
              borderBottom: "1px solid",
              borderColor: "divider",
            }}
          >
            <Stack direction="row" alignItems="center">
              <Box
                sx={{
                  width: 44,
                  height: 44,
                  borderRadius: 2,
                  display: "grid",
                  placeItems: "center",
                  bgcolor: "rgba(245, 166, 35, 0.12)",
                  border: "1px solid",
                  borderColor: "primary.main",
                  color: "primary.main",
                }}
              >
                <Moped />
              </Box>

              <Typography
                sx={{
                  px: 1,
                  mb: 0.7,
                  fontFamily: "fontFamily.primary",
                  color: "text.primary",
                  fontSize: "1rem",
                }}
              >
                CADETES POR CERRAR TURNO
              </Typography>
            </Stack>

            <Tabs
              aria-label="Cadetes por cerrar turno"
              value={rider?.riderId || false}
              onChange={(_event, value) => setRiderId(value)}
              variant="scrollable"
              scrollButtons="auto"
              allowScrollButtonsMobile
              sx={{
                minHeight: 48,
                "& .MuiTab-root": {
                  minHeight: 48,
                  textTransform: "none",
                  fontFamily: "fontFamily.primary",
                  color: "text.secondary",
                },
                "& .Mui-selected": {
                  color: "primary.main !important",
                },
              }}
            >
              {group.riders.map((item) => (
                <Tab
                  key={item.riderId}
                  value={item.riderId}
                  icon={<Moped fontSize="small" />}
                  iconPosition="start"
                  sx={{ fontFamily: "fontFamily.primary" }}
                  label={
                    <Stack direction="row" gap={1} alignItems="center">
                      {item.name}
                      <Chip
                        size="small"
                        color="primary"
                        label={item.trips || 0}
                      />
                    </Stack>
                  }
                />
              ))}
            </Tabs>
          </Box>

          <Box sx={{ p: { xs: 1, sm: 2 } }}>
            <PendingRiderClosureCard
              group={group}
              rider={rider}
              canOperate={canOperate}
              onOpenClosure={onOpenClosure}
            />
          </Box>
        </Paper>
      )}
    </Stack>
  );
};

// ---- Material UI ----
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  Stack,
  Paper,
  TextField,
  Typography,
} from "@mui/material";
// Icons
import { ArrowBack, Payment, Payments } from "@mui/icons-material";
// ---------------------

// ---- Utils ----
import { cartTotals, money } from "../totemCart.js";
// ---------------

export const TotemCustomerStep = ({
  cart,
  customer,
  onBack,
  onPay,
  pointAvailable = false,
  busy,
  error,
}) => {
  const totals = cartTotals(cart);

  const pointsValid =
    !totals.points || (customer && customer.points >= totals.points);
  const nameValid = !customer || Boolean(customer.name?.trim());

  const choices = [
    {
      title:
        totals.amount > 0
          ? "Pagar con Point de Mercado Pago"
          : "Confirmar canje",
      icon: <Payment />,
      onClick: () => onPay("MERCADO PAGO"),
      disabled:
        busy ||
        !nameValid ||
        !pointsValid ||
        (totals.amount > 0 && !pointAvailable),
    },
    ...(totals.amount > 0
      ? [
          {
            title: "Pagar con efectivo en mostrador",
            icon: <Payments />,
            onClick: () => onPay("EFECTIVO"),
            disabled: busy || !nameValid || !pointsValid,
          },
        ]
      : []),
  ];

  return (
    <Box
      component="section"
      aria-labelledby="totem-customer-step-title"
      sx={{
        flex: "1 0 auto",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        p: { xs: 2, sm: 3 },
      }}
    >
      <Stack spacing={2} sx={{ width: "100%", maxWidth: 860 }}>
        <Paper
          elevation={0}
          sx={{
            position: "relative",
            overflow: "hidden",
            borderRadius: 3,
            boxShadow: "0 16px 48px rgba(0,0,0,0.18)",
            border: "1px solid",
            borderColor: "primary.main",
            p: { xs: 2.5, sm: 4 },
          }}
        >
          <Box
            aria-hidden="true"
            sx={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: 60,
              bgcolor: "background.default",
              clipPath: "polygon(0 100%, 100% 15%, 100% 100%)",
              pointerEvents: "none",
            }}
          />

          <Stack spacing={3} sx={{ width: "100%", maxWidth: 720, m: "auto" }}>
            <Typography
              id="totem-customer-step-title"
              component="h1"
              sx={{
                fontFamily: "fontFamily.primary",
                fontSize: { xs: "1.5rem", sm: "2rem" },
                color: "text.primary",
                textAlign: "center",
              }}
            >
              INDICANOS COMO VAS A PAGAR TU PEDIDO
            </Typography>

            {error && <Alert severity="warning">{error}</Alert>}

            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: {
                  xs: "1fr",
                  sm: `repeat(${choices.length}, minmax(0, 1fr))`,
                },
              }}
            >
              {choices.map(({ title, icon, onClick, disabled }, index) => (
                <Box
                  key={title}
                  sx={{
                    p: { xs: 1, sm: 2 },
                    borderLeft: { sm: index ? "1px solid" : "none" },
                    borderTop: {
                      xs: index ? "1px solid" : "none",
                      sm: "none",
                    },
                    borderColor: "divider",
                  }}
                >
                  <ButtonBase
                    onClick={onClick}
                    disabled={disabled}
                    sx={{
                      width: "100%",
                      minHeight: { xs: 100, sm: 200 },
                      p: 1.5,
                      borderRadius: 2,
                      display: "flex",
                      flexDirection: { xs: "row", sm: "column" },
                      gap: 2,
                      "&.Mui-disabled": { opacity: 0.5 },
                      "&.Mui-focusVisible": {
                        outline: "3px solid",
                        outlineColor: "primary.main",
                      },
                    }}
                  >
                    <Box
                      sx={{
                        display: "grid",
                        placeItems: "center",
                        flexShrink: 0,
                        width: { xs: 64, sm: 100 },
                        height: { xs: 64, sm: 100 },
                        borderRadius: "50%",
                        bgcolor: "primary.main",
                        color: "primary.contrastText",
                        "& .MuiSvgIcon-root": {
                          fontSize: { xs: 32, sm: 48 },
                        },
                      }}
                    >
                      {icon}
                    </Box>

                    <Typography
                      sx={{
                        fontFamily: "fontFamily.secondary",
                        fontSize: { xs: "1.1rem", sm: "1.3rem" },
                        maxWidth: 240,
                        textAlign: "center",
                      }}
                    >
                      {title}
                    </Typography>
                  </ButtonBase>
                </Box>
              ))}
            </Box>

            {totals.amount > 0 && !pointAvailable && (
              <Alert severity="info">
                El pago con Point no está disponible. Podés pagar en mostrador.
              </Alert>
            )}

            {busy && (
              <Typography role="status" textAlign="center">
                Verificando compra...
              </Typography>
            )}

            {customer && (
              <Alert severity="success">
                Cuenta identificada. {customer.points} puntos disponibles.
              </Alert>
            )}

            {customer && (
              <Stack spacing={3}>
                <TextField
                  fullWidth
                  label="Tu nombre"
                  value={customer.name}
                  InputProps={{ readOnly: true }}
                  disabled={busy}
                />

                <TextField
                  fullWidth
                  label="DNI / CUIT / CUIL"
                  value={customer.cuit}
                  InputProps={{ readOnly: true }}
                />
              </Stack>
            )}

            {totals.points > 0 && (
              <Alert severity={pointsValid ? "info" : "warning"}>
                {totals.points} puntos a canjear.
                {!pointsValid &&
                  " Tu cuenta no tiene puntos suficientes para este pedido. Volvé al carrito para modificarlo o cambiá la identificación."}
              </Alert>
            )}

            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={1}
              alignItems={{ xs: "center", sm: "baseline" }}
              justifyContent="space-between"
            >
              <Typography
                variant="h4"
                sx={{
                  fontFamily: "fontFamily.secondary",
                  color: "primary.main",
                }}
              >
                Total a pagar
              </Typography>

              <Typography
                variant="h4"
                sx={{ fontFamily: "fontFamily.primary", color: "primary.main" }}
              >
                {money(totals.amount / 100)}
              </Typography>
            </Stack>

            <Button
              startIcon={<ArrowBack />}
              variant="contained"
              color="primary"
              disabled={busy}
              onClick={onBack}
              sx={{ minHeight: 48 }}
            >
              Cambiar identificación
            </Button>
          </Stack>
        </Paper>
      </Stack>
    </Box>
  );
};

import { useEffect, useState } from "react";

// ---- Material UI ----
import {
  Alert,
  Checkbox,
  Chip,
  ListItemText,
  MenuItem,
  Stack,
  TextField,
} from "@mui/material";
// ---------------------

// ---- Context ----
import { useUser } from "@/context/Users.jsx";
// -----------------

// ---- Services ----
import { getCashRegistersService } from "@/services/cashRegister.js";
// ------------------

export const StaffCashRegisterFields = ({
  form,
  onChange,
  disabled = false,
}) => {
  const { userState } = useUser();
  const admin = userState?.user;

  const [registers, setRegisters] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    if (admin?.role !== "admin") return;
    getCashRegistersService({ restaurantId: admin.id, includeInactive: true })
      .then((rows) => {
        if (active) setRegisters(Array.isArray(rows) ? rows : []);
      })
      .catch((failure) => {
        if (active)
          setError(failure?.message || "No se pudieron cargar las cajas");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [admin?.id, admin?.role]);

  if (admin?.role !== "admin") return null;
  const ids = form.allowedCashRegisterIds || [];

  return (
    <Stack spacing={2} sx={{ mt: 2 }}>
      {error && <Alert severity="error">{error}</Alert>}

      <TextField
        select
        fullWidth
        label="Cajas permitidas"
        disabled={disabled || loading || Boolean(error)}
        SelectProps={{
          multiple: true,
          renderValue: (selected) => (
            <Stack direction="row" gap={0.5} flexWrap="wrap">
              {selected.map((id) => (
                <Chip
                  key={id}
                  size="small"
                  label={
                    registers.find((row) => row.id === id)?.name ||
                    "Caja no disponible"
                  }
                />
              ))}
            </Stack>
          ),
        }}
        value={ids}
        onChange={(event) => {
          const next =
            typeof event.target.value === "string"
              ? event.target.value.split(",")
              : event.target.value;
          onChange("allowedCashRegisterIds", next);
          if (!next.includes(form.defaultCashRegisterId))
            onChange("defaultCashRegisterId", null);
        }}
        helperText="Sin cajas asignadas, el empleado no podrá operar cajas."
        sx={{
          fontFamily: "fontFamily.primary",
          textTransform: "uppercase",
        }}
      >
        {registers.map((row) => (
          <MenuItem
            key={row.id}
            value={row.id}
            disabled={row.isActive === false && !ids.includes(row.id)}
          >
            <Checkbox checked={ids.includes(row.id)} />
            <ListItemText
              primary={row.name}
              secondary={
                row.isActive === false ? `${row.code} · Inactiva` : row.code
              }
              sx={{
                fontFamily: "fontFamily.primary",
                textTransform: "uppercase",
              }}
            />
          </MenuItem>
        ))}
      </TextField>

      <TextField
        select
        fullWidth
        label="Caja predeterminada"
        value={form.defaultCashRegisterId || ""}
        disabled={disabled || loading || !ids.length || Boolean(error)}
        onChange={(event) =>
          onChange("defaultCashRegisterId", event.target.value || null)
        }
        helperText="Se selecciona al ingresar si no hay otra caja permitida guardada."
        sx={{
          fontFamily: "fontFamily.primary",
          textTransform: "uppercase",
        }}
      >
        <MenuItem value="" sx={{ fontFamily: "fontFamily.secondary" }}>
          Sin predeterminada
        </MenuItem>

        {registers
          .filter((row) => ids.includes(row.id))
          .map((row) => (
            <MenuItem
              key={row.id}
              value={row.id}
              disabled={row.isActive === false}
              sx={{
                fontFamily: "fontFamily.primary",
                textTransform: "uppercase",
              }}
            >
              {row.name}
              {row.isActive === false ? " (inactiva)" : ""}
            </MenuItem>
          ))}
      </TextField>
    </Stack>
  );
};

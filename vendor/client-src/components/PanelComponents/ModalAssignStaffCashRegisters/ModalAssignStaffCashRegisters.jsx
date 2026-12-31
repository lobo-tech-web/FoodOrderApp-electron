import { useEffect, useState } from "react";

// ---- Material UI ----
import {
  Alert,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { PointOfSale as PointOfSaleIcon } from "@mui/icons-material";
// ---------------------

// ---- Services ----
import { getRestaurantStaffService } from "@/services/restaurantStaff.js";
import { assignStaffCashRegistersService } from "@/services/cashRegister.js";
// ------------------

// ---- Components ----
import { StaffCashRegisterFields } from "./StaffCashRegisterFields.jsx";
// --------------------

export const ModalAssignStaffCashRegisters = ({
  open,
  onClose,
  user,
  onSaved,
}) => {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [staff, setStaff] = useState([]);
  const [selected, setSelected] = useState("");
  const [form, setForm] = useState({
    allowedCashRegisterIds: [],
    defaultCashRegisterId: null,
  });

  useEffect(() => {
    if (!open || user?.role !== "admin") return;

    let active = true;
    setLoading(true);
    setError("");
    setSelected("");
    setStaff([]);
    getRestaurantStaffService(user.id)
      .then((rows) => {
        if (active)
          setStaff(
            rows.filter((row) =>
              ["manager", "cashier"].includes(row.staffRole),
            ),
          );
      })
      .catch((failure) => {
        if (active)
          setError(failure.message || "No se pudieron obtener los empleados");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, user?.id, user?.role]);

  if (user?.role !== "admin") return null;

  const save = async () => {
    if (saving || !selected) return;

    setSaving(true);
    setError("");

    try {
      await assignStaffCashRegistersService(selected, form);
      await onSaved();
      onClose();
    } catch (failure) {
      setError(failure.message || "No se pudo guardar la asignación");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={saving ? undefined : onClose}
      maxWidth="sm"
      fullWidth
    >
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 2 }}>
        <PointOfSaleIcon color="primary" sx={{ bgcolor: "button.shadow" }} />
        <Typography
          sx={{ fontFamily: "fontFamily.primary", fontSize: "1.4rem" }}
        >
          ASIGNAR CAJAS A EMPLEADOS
        </Typography>
      </DialogTitle>

      <DialogContent dividers>
        <Stack spacing={2}>
          <Alert severity="info" sx={{ fontFamily: "fontFamily.secondary" }}>
            Solo los encargados y cajeros utilizan cajas, la predeterminada debe
            estar entre las permitidas.
          </Alert>

          {error && <Alert severity="error">{error}</Alert>}

          <TextField
            select
            fullWidth
            label="Empleado"
            value={selected}
            disabled={loading || saving}
            onChange={(event) => {
              const employee = staff.find(
                (row) => row.id === event.target.value,
              );
              setSelected(employee.id);
              setForm({
                allowedCashRegisterIds: employee.allowedCashRegisterIds || [],
                defaultCashRegisterId: employee.defaultCashRegisterId || null,
              });
            }}
            sx={{ fontFamily: "fontFamily.secondary" }}
          >
            {staff.map((row) => (
              <MenuItem
                key={row.id}
                value={row.id}
                sx={{ fontFamily: "fontFamily.secondary" }}
              >
                {row.name} ·{" "}
                {row.staffRole === "manager" ? "Encargado" : "Cajero"}
                {row.status === false ? " (inactivo)" : ""}
              </MenuItem>
            ))}
          </TextField>

          {!loading && !staff.length && !error && (
            <Alert severity="info" sx={{ fontFamily: "fontFamily.secondary" }}>
              No hay encargados ni cajeros registrados.
            </Alert>
          )}

          {selected && (
            <fieldset
              disabled={saving}
              style={{ border: 0, padding: 0, margin: 0 }}
            >
              <StaffCashRegisterFields
                disabled={saving}
                form={form}
                onChange={(key, value) =>
                  setForm((prev) => ({ ...prev, [key]: value }))
                }
              />
            </fieldset>
          )}
        </Stack>
      </DialogContent>

      <DialogActions>
        <Button
          variant="outlined"
          disabled={saving}
          onClick={onClose}
          sx={{ fontFamily: "fontFamily.primary" }}
        >
          Cancelar
        </Button>

        <Button
          variant="contained"
          disabled={!selected || saving || loading}
          onClick={save}
          sx={{ fontFamily: "fontFamily.primary" }}
        >
          {saving ? "Guardando…" : "Guardar asignación"}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

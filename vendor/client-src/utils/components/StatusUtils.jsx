// ---- Icons ----
import {
  Pending as PendingIcon,
  FactCheck as FactCheckIcon,
  DeliveryDining as DeliveryDiningIcon,
  CheckCircle as CheckCircleIcon,
  AlarmOn as ReadyIcon,
  Cancel as CancelIcon,
} from "@mui/icons-material";
// ---------------

export const statusOptions = [
  {
    value: "PENDIENTE A CONFIRMAR",
    color: "#ff9800",
    icon: <PendingIcon sx={{ color: "#ff9800" }} />,
  },
  {
    value: "EN PREPARACIÓN",
    color: "#2196f3",
    icon: <FactCheckIcon sx={{ color: "#2196f3" }} />,
  },
  {
    value: "LISTO PARA ENTREGAR",
    color: "#ffea00",
    icon: <ReadyIcon sx={{ color: "#ffea00" }} />,
  },
  {
    value: "EN ENVIO",
    color: "#9c27b0",
    icon: <DeliveryDiningIcon sx={{ color: "#9c27b0" }} />,
  },
  {
    value: "FINALIZADO",
    color: "#4caf50",
    icon: <CheckCircleIcon sx={{ color: "#4caf50" }} />,
  },
  {
    value: "CANCELADO",
    color: "#f44336",
    icon: <CancelIcon sx={{ color: "#f44336" }} />,
  },
];

export const getStatusOption = (status) => {
  return statusOptions.find((option) => option.value === status) || null;
};

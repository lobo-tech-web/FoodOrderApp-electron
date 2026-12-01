import { useEffect, useState, useMemo } from "react";

// ---- MATERIAL UI ----
import {
  Box,
  Button,
  Typography,
  Paper,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Tabs,
  Tab,
  Alert,
  LinearProgress,
  TextField,
  FormControl,
  Select,
  MenuItem,
  FormControlLabel,
  Checkbox,
  Tooltip,
  IconButton,
  useMediaQuery,
  useTheme,
} from "@mui/material";
// ICONS
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
// ---------------------

// ---- COMPONENTS ----
import { LoadingComponent } from "@/components/LoadingComponent/LoadingComponent.jsx";
// --------------------

// ---- HOOKS ----
import { useAlert } from "@/hooks/Alert.jsx";
// ---------------

// ---- UTILS ----
import { provinciasYciudades } from "@/utils/argentinaLocations.js";
import {
  buildUserEditState,
  buildModalEditUserPayload,
} from "@/utils/userUtils.js";
import { paymentMethods } from "@/utils/components/PaymentUtils.jsx";
import { orderTypeOptions } from "@/utils/components/OrderTypeUtils.jsx";
// ---------------

// ---- CONTEXT ----
import { useUser } from "@/context/Users.jsx";
// -----------------

// ---- SERVICES ----
import {
  deleteUserService,
  getUserForEditingService,
} from "@/services/users.js";
// ------------------

// ---- STYLES ----
const textFieldStyle = {
  "& .MuiInputBase-root": {
    fontFamily: "fontFamily.primary",
    fontSize: { xs: "14px", sm: "16px", md: "16px" },
    minHeight: { xs: "48px", sm: "56px", md: "56px" },
    color: "text.primary",
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderRadius: { xs: "8px", sm: "12px" },
  },
  "& .MuiOutlinedInput-root": {
    "& fieldset": {
      borderColor: "rgba(184, 182, 186, 0.3)",
      borderWidth: "1px",
    },
    "&:hover fieldset": {
      borderColor: "primary.main",
      borderWidth: "1px",
    },
    "&.Mui-focused fieldset": {
      borderColor: "primary.main",
      borderWidth: "2px",
      boxShadow: "0 0 0 3px rgba(245, 166, 35, 0.2)",
    },
  },
  width: "100%",
  marginBottom: { xs: "16px", sm: "20px", md: "20px" },
};

const labelStyle = {
  fontFamily: "fontFamily.primary",
  color: "primary.main",
  fontWeight: "bold",
  fontSize: { xs: "14px", sm: "16px", md: "16px" },
  lineHeight: 1,
  margin: 0,
};

const labelContainerStyle = {
  display: "flex",
  alignItems: "center",
  gap: { xs: 1, sm: 1.5, md: 1.5 },
  mb: { xs: 1, sm: 1.5, md: 1 },
};

const cancelButtonStyle = {
  fontFamily: "fontFamily.primary",
  bgcolor: "primary.dark",
  color: "text.primary",
};

const submitButtonStyle = {
  fontFamily: "fontFamily.primary",
  bgcolor: "primary.main",
  color: "text.terciary",
};

const deleteButtonStyle = {
  fontFamily: "fontFamily.primary",
  bgcolor: "error.main",
  color: "text.primary",
};
// --------------------

export const ModalEditUser = ({ show, handleClose, isEditing, showUser }) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const isXsScreen = useMediaQuery(theme.breakpoints.down("xs"));
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"));

  const [loading, setLoading] = useState(false);
  const { AlertComponent, showAlert } = useAlert();
  const { userState, userModifier } = useUser();
  const [user, setUser] = useState(() => buildUserEditState(showUser || {}));
  const [selectedTab, setSelectedTab] = useState(0);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [reloadDetails, setReloadDetails] = useState(0);

  const provinceOptions = Object.keys(provinciasYciudades);
  const cityOptions = useMemo(() => {
    return provinciasYciudades[user.state] || [];
  }, [user.state]);

  const activityOptions = [
    { value: "hamburgueseria", label: "Hamburguesería" },
    { value: "panaderia", label: "Panadería" },
    { value: "cafeteria", label: "Cafetería" },
    { value: "pizzeria", label: "Pizzería" },
    { value: "gastronomia_general", label: "Gastronomía general" },
  ];

  // Días de la semana
  const daysOfWeek = [
    "LUNES",
    "MARTES",
    "MIÉRCOLES",
    "JUEVES",
    "VIERNES",
    "SÁBADO",
    "DOMINGO",
  ];

  const handleInputChange = ({ target: { name, value, type, checked } }) => {
    setUser((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
      ...(name === "state" && { city: "" }),
      ...(name === "role" && value !== "admin"
        ? { activity: null, businessSlug: null, customDomain: null }
        : {}),
    }));
  };

  const toggleArrayValue = (field, value) => {
    setUser((prev) => {
      const currentValues = Array.isArray(prev[field]) ? prev[field] : [];

      const newValues = currentValues.includes(value)
        ? currentValues.filter((item) => item !== value)
        : [...currentValues, value];

      return {
        ...prev,
        [field]: newValues,
      };
    });
  };

  const isRestaurant = user.role === "admin";
  const activeTab = isRestaurant ? selectedTab : 0;

  const canEditRoleAndStatus = userState?.user?.role === "dev";

  // Manejar cambios en los horarios
  const handleWorkingHoursChange = (day, value) => {
    setUser((prev) => ({
      ...prev,
      workingHours: {
        ...(prev.workingHours || {}),
        [day]: value,
      },
    }));
  };

  // Formatear los horarios para mostrar en los campos de texto
  const formatWorkingHoursForDisplay = (workingHours, day) => {
    if (!workingHours) return "";

    const dayHours = workingHours[day];

    // Si es un array, lo unimos con comas
    if (Array.isArray(dayHours)) {
      return dayHours.join(", ");
    }

    // Si es un string, lo devolvemos directamente
    if (typeof dayHours === "string") {
      return dayHours;
    }

    return "";
  };

  const handleDeleteUser = async (userId) => {
    const isConfirmed = window.confirm(
      "¿Estás seguro de que quieres eliminar este USUARIO?",
    );
    if (!isConfirmed) return;
    setLoading(true);
    try {
      await deleteUserService(userId);
      showAlert("USUARIO eliminado correctamente", "success");
      handleClose();
    } catch (error) {
      showAlert("Error al eliminar el USUARIO", "error");
    } finally {
      setLoading(false);
    }
  };

  const resetUser = () => {
    handleClose();
    setUser(buildUserEditState());
    setSelectedTab(0);
  };

  const handleSaveChanges = async () => {
    if (loadingDetails || detailsError) return;
    if (isRestaurant && user.paymentMethods.length === 0) {
      setSelectedTab(1);
      return showAlert(
        "Seleccioná al menos un método de pago para el local",
        "warning",
      );
    }
    if (
      !user.name ||
      !user.email ||
      !user.cuit ||
      !user.phone ||
      !user.address ||
      !user.city ||
      !user.state ||
      !user.postalCode ||
      !user.whatsappNumber
    )
      return showAlert(
        "Por favor completar todos los campos requeridos obligatoriamente",
        "warning",
      );

    setLoading(true);
    try {
      const payload = buildModalEditUserPayload({
        userData: user,
        viewerRole: userState?.user?.role,
      });

      await userModifier(payload);
      showAlert("Usuario actualizado correctamente!", "success");
      resetUser();
    } catch (error) {
      const errorMessage = error || "Error desconocido";
      showAlert(errorMessage, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!show) return;
    let current = true;
    setSelectedTab(0);
    setDetailsError("");
    setUser(buildUserEditState(showUser || {}));

    if (!isEditing) {
      setLoadingDetails(false);
      return;
    }
    if (!showUser?.id) {
      setLoadingDetails(false);
      setDetailsError("No se recibió el ID del usuario a editar");
      return;
    }

    setLoadingDetails(true);
    getUserForEditingService(showUser.id)
      .then((profile) => {
        if (!profile?.id || String(profile.id) !== String(showUser.id)) {
          throw new Error(
            "El servidor no devolvió el perfil privado solicitado",
          );
        }
        if (current) setUser(buildUserEditState(profile));
      })
      .catch((error) => {
        if (current)
          setDetailsError(
            error?.message || "No se pudo cargar la configuración del usuario",
          );
      })
      .finally(() => {
        if (current) setLoadingDetails(false);
      });

    return () => {
      current = false;
    };
  }, [show, isEditing, showUser, reloadDetails]);

  if (loading) return <LoadingComponent message={"Guardando cambios..."} />;

  return (
    <>
      <Dialog
        open={show}
        onClose={handleClose}
        maxWidth={isDesktop ? "md" : "sm"}
        fullWidth
        fullScreen={isXsScreen}
        PaperProps={{
          sx: {
            borderRadius: {
              xs: isXsScreen ? 0 : "12px",
              sm: "16px",
              md: "20px",
            },
            overflow: "hidden",
            bgcolor: "background.default",
            boxShadow: "primary.main",
            border: "primary.main",
            maxHeight: { xs: "100vh", sm: "90vh", md: "85vh" },
            width: { xs: "100%", sm: "auto", md: "600px" },
            margin: { xs: 0, sm: "32px" },
          },
        }}
        TransitionProps={{
          style: {
            transition: isMobile
              ? "transform 300ms ease-in-out"
              : "opacity 300ms ease-in-out",
          },
        }}
      >
        <DialogTitle
          sx={{
            bgcolor: "background.main",
            color: "text.primary",
            padding: { xs: 2, sm: 3, md: 3 },
            borderBottom: "2px solid #f5a623",
            position: { xs: "sticky", sm: "static" },
            top: 0,
            zIndex: 1,
          }}
        >
          <Typography
            sx={{
              fontFamily: "fontFamily.primary",
              fontSize: "1.2rem",
              color: "primary.main",
              display: "flex",
              alignItems: "center",
              gap: { xs: 0.5, sm: 1, md: 1.5 },
              fontWeight: "bold",
            }}
          >
            {isEditing ? "EDITAR USUARIO" : "CREAR USUARIO"}
          </Typography>
        </DialogTitle>

        <Tabs
          value={activeTab}
          onChange={(_, value) => setSelectedTab(value)}
          variant="scrollable"
          scrollButtons="auto"
          aria-label="Secciones del usuario"
          sx={{
            bgcolor: "background.paper",
            borderBottom: 1,
            borderColor: "divider",
            px: 1,
          }}
        >
          <Tab
            id="edit-user-tab-0"
            aria-controls="edit-user-panel-0"
            label="Información general"
            sx={{ fontFamily: "fontFamily.primary", fontSize: "1rem" }}
          />
          <Tab
            id="edit-user-tab-1"
            aria-controls="edit-user-panel-1"
            label="Datos del local"
            disabled={!isRestaurant}
            sx={{ fontFamily: "fontFamily.primary", fontSize: "1rem" }}
          />
          <Tab
            id="edit-user-tab-2"
            aria-controls="edit-user-panel-2"
            label="Horarios del local"
            disabled={!isRestaurant}
            sx={{ fontFamily: "fontFamily.primary", fontSize: "1rem" }}
          />
        </Tabs>
        {loadingDetails && (
          <LinearProgress aria-label="Cargando configuración del usuario" />
        )}

        <DialogContent>
          {detailsError && (
            <Alert
              severity="error"
              action={
                <Button
                  color="inherit"
                  onClick={() => setReloadDetails((value) => value + 1)}
                >
                  Reintentar
                </Button>
              }
            >
              {detailsError}
            </Alert>
          )}

          <Paper
            elevation={0}
            sx={{
              p: { xs: 2, sm: 3, md: 4 },
              bgcolor: "background.paper",
              borderRadius: { xs: "8px", sm: "12px" },
              border: "1px solid rgba(184, 182, 186, 0.1)",
              mb: { xs: 2, sm: 3 },
              mt: { xs: 1, sm: 1.5 },
            }}
          >
            <Box
              component="fieldset"
              disabled={loadingDetails || Boolean(detailsError)}
              sx={{ mt: 1, p: 0, m: 0, minWidth: 0, border: 0 }}
            >
              <Box
                role="tabpanel"
                id="edit-user-panel-0"
                aria-labelledby="edit-user-tab-0"
                hidden={activeTab !== 0}
              >
                {/* CAMPOS DE SÓLO LECTURA */}
                {userState?.user?.role === "dev" &&
                  [
                    { label: "USER ID", name: "id", type: "text" },
                    { label: "N° USUARIO", name: "userNumber", type: "number" },
                  ].map((field) => (
                    <Box key={field.name}>
                      <Box sx={labelContainerStyle}>
                        <Typography sx={labelStyle}>{field.label}</Typography>
                      </Box>

                      <TextField
                        disabled
                        fullWidth
                        name={field.name}
                        type={field.type}
                        value={user[field.name]}
                        sx={{
                          ...textFieldStyle,
                          "& .MuiInputBase-input": {
                            padding: {
                              xs: "14px 16px",
                              sm: "16px 20px",
                              md: "20px 24px",
                            },
                          },
                        }}
                      />
                    </Box>
                  ))}

                {/* CAMPOS DE INFORMACIÓN DE USUARIO */}
                {[
                  { label: "EMAIL", name: "email", type: "text" },
                  { label: "NOMBRE", name: "name", type: "text" },
                  { label: "DNI/CUIT/CUIL", name: "cuit", type: "text" },
                  { label: "TELÉFONO", name: "phone", type: "text" },
                  { label: "DIRECCIÓN", name: "address", type: "text" },
                  { label: "WHATSAPP", name: "whatsappNumber", type: "text" },
                  { label: "CP", name: "postalCode", type: "text" },
                ].map((field) => (
                  <Box key={field.name}>
                    <Box sx={labelContainerStyle}>
                      <Typography sx={labelStyle}>{field.label}</Typography>
                    </Box>

                    <TextField
                      fullWidth
                      required
                      name={field.name}
                      type={field.type}
                      value={user[field.name]}
                      onChange={handleInputChange}
                      sx={{
                        ...textFieldStyle,
                        "& .MuiInputBase-input": {
                          padding: {
                            xs: "14px 16px",
                            sm: "16px 20px",
                            md: "20px 24px",
                          },
                        },
                      }}
                    />
                  </Box>
                ))}

                <Box>
                  <Box sx={labelContainerStyle}>
                    <Typography sx={labelStyle}>PROVINCIA</Typography>
                  </Box>
                  <FormControl fullWidth required sx={textFieldStyle}>
                    <Select
                      name="state"
                      value={user.state || ""}
                      onChange={handleInputChange}
                      displayEmpty
                      renderValue={(selected) => {
                        if (!selected) {
                          return (
                            <Typography sx={{ color: "text.disabled" }}>
                              Selecciona una provincia
                            </Typography>
                          );
                        }
                        return selected;
                      }}
                      sx={{
                        fontFamily: "fontFamily.terciary",
                        color: "text.primary",
                      }}
                    >
                      {provinceOptions.map((provincia) => (
                        <MenuItem
                          key={provincia}
                          value={provincia}
                          sx={{
                            fontFamily: "fontFamily.terciary",
                            color: "text.primary",
                          }}
                        >
                          {provincia}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Box>

                <Box>
                  <Box sx={labelContainerStyle}>
                    <Typography sx={labelStyle}>LOCALIDAD</Typography>
                  </Box>
                  <FormControl fullWidth required sx={textFieldStyle}>
                    <Select
                      name="city"
                      value={user.city || ""}
                      onChange={handleInputChange}
                      displayEmpty
                      renderValue={(selected) => {
                        if (!selected) {
                          return (
                            <Typography sx={{ color: "text.disabled" }}>
                              {user.state
                                ? "Selecciona una localidad"
                                : "Primero selecciona una provincia"}
                            </Typography>
                          );
                        }
                        return selected;
                      }}
                      sx={{
                        fontFamily: "fontFamily.terciary",
                        color: "text.primary",
                      }}
                    >
                      {cityOptions.map((ciudad) => (
                        <MenuItem
                          key={ciudad}
                          value={ciudad}
                          sx={{
                            fontFamily: "fontFamily.terciary",
                            color: "text.primary",
                          }}
                        >
                          {ciudad}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Box>

                {canEditRoleAndStatus && (
                  <Box>
                    <Box sx={labelContainerStyle}>
                      <Typography sx={labelStyle}>ROLES</Typography>
                    </Box>

                    <FormControl fullWidth sx={textFieldStyle}>
                      <Select
                        name="role"
                        value={user.role || ""}
                        onChange={handleInputChange}
                        sx={{
                          fontFamily: "fontFamily.terciary",
                          color: "text.primary",
                        }}
                      >
                        {["user", "admin", "dev"].map((role) => (
                          <MenuItem
                            key={role}
                            value={role}
                            sx={{
                              fontFamily: "fontFamily.terciary",
                              color: "text.primary",
                            }}
                          >
                            {role?.toUpperCase()}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={Boolean(user.status)}
                          onChange={handleInputChange}
                          name="status"
                          sx={{
                            "&.Mui-checked": {
                              color: "primary.main",
                            },
                          }}
                        />
                      }
                      label="STATUS"
                      sx={{
                        fontFamily: "fontFamily.primary",
                        color: "primary.main",
                      }}
                    />
                  </Box>
                )}
              </Box>

              <Box
                role="tabpanel"
                id="edit-user-panel-1"
                aria-labelledby="edit-user-tab-1"
                hidden={activeTab !== 1}
              >
                {/* MODIF. ROLE DEV */}
                {isRestaurant && (
                  <Box sx={{ mb: 1.5 }}>
                    <Typography
                      sx={{
                        fontFamily: "fontFamily.primary",
                        fontSize: "1.2rem",
                        color: "text.primary",
                        borderBottom: 1,
                        borderColor: "primary.main",
                        mb: 2,
                      }}
                    >
                      DATOS DEL LOCAL
                    </Typography>
                    {[
                      {
                        label: "NOMBRE DEL LOCAL",
                        name: "businessName",
                        type: "text",
                      },
                      {
                        label: "WHATSAPP DEL LOCAL",
                        name: "whatsappNumber",
                        type: "text",
                      },
                      {
                        label: "URL DEL LOCAL",
                        name: "businessUrl",
                        type: "text",
                        disabled: !canEditRoleAndStatus,
                      },
                      {
                        label: "SLUG DEL LOCAL",
                        name: "businessSlug",
                        type: "text",
                        disabled: !canEditRoleAndStatus,
                      },
                      {
                        label: "DOMINIO PERSONALIZADO",
                        name: "customDomain",
                        type: "text",
                        disabled: !canEditRoleAndStatus,
                      },
                      {
                        label: "URL LOGO",
                        name: "businessLogoUrl",
                        type: "text",
                        disabled: !canEditRoleAndStatus,
                      },
                      {
                        label: "ID LOGO IMAGEKIT",
                        name: "businessLogoId",
                        type: "text",
                        disabled: true,
                      },
                      {
                        label: "LINK MERCADOPAGO",
                        name: "mercadoPagoLink",
                        type: "text",
                      },
                      {
                        label: "ALIAS BANCARIO",
                        name: "transferPaymentAlias",
                        type: "text",
                      },
                    ].map((field) => (
                      <Box key={field.name}>
                        <Box sx={labelContainerStyle}>
                          <Typography sx={labelStyle}>{field.label}</Typography>
                        </Box>

                        <TextField
                          fullWidth
                          disabled={Boolean(field.disabled)}
                          name={field.name}
                          type={field.type}
                          value={user[field.name] || ""}
                          onChange={handleInputChange}
                          sx={{
                            ...textFieldStyle,
                            "& .MuiInputBase-input": {
                              padding: {
                                xs: "14px 16px",
                                sm: "16px 20px",
                                md: "20px 24px",
                              },
                            },
                          }}
                        />
                      </Box>
                    ))}

                    {canEditRoleAndStatus && user.role === "admin" && (
                      <Box>
                        <Box sx={labelContainerStyle}>
                          <Typography sx={labelStyle}>
                            ACTIVIDAD DEL LOCAL
                          </Typography>
                        </Box>

                        <TextField
                          select
                          fullWidth
                          label="Actividad del local"
                          value={user.activity ?? ""}
                          onChange={(event) => {
                            setUser((previous) => ({
                              ...previous,
                              activity: event.target.value || null,
                            }));
                          }}
                          sx={{ fontFamily: "fontFamily.secondary" }}
                        >
                          <MenuItem
                            value=""
                            sx={{ fontFamily: "fontFamily.secondary" }}
                          >
                            Sin configurar
                          </MenuItem>

                          {activityOptions.map((activity) => (
                            <MenuItem
                              key={activity.value}
                              value={activity.value}
                              sx={{ fontFamily: "fontFamily.secondary" }}
                            >
                              {activity.label}
                            </MenuItem>
                          ))}
                        </TextField>
                      </Box>
                    )}
                  </Box>
                )}

                {isRestaurant && (
                  <Box sx={{ mt: 3, mb: 3 }}>
                    <Typography
                      sx={{
                        fontFamily: "fontFamily.primary",
                        fontSize: "1.2rem",
                        color: "text.primary",
                        borderBottom: 1,
                        borderColor: "primary.main",
                      }}
                    >
                      CONFIGURACIÓN DEL MENÚ
                    </Typography>

                    <Typography
                      sx={{
                        fontFamily: "fontFamily.primary",
                        color: "primary.main",
                        mt: 1.5,
                        mb: 1,
                      }}
                    >
                      MÉTODOS DE PAGO
                    </Typography>

                    <Box sx={{ mb: 3 }}>
                      {paymentMethods.map((method) => (
                        <FormControlLabel
                          key={method.value}
                          control={
                            <Checkbox
                              checked={
                                Array.isArray(user.paymentMethods) &&
                                user.paymentMethods.includes(method.value)
                              }
                              onChange={() =>
                                toggleArrayValue("paymentMethods", method.value)
                              }
                              sx={{
                                "&.Mui-checked": { color: "primary.main" },
                              }}
                            />
                          }
                          label={
                            <Box
                              sx={{
                                display: "flex",
                                alignItems: "center",
                                gap: 1,
                              }}
                            >
                              {method.icon}
                              <Typography
                                sx={{ fontFamily: "fontFamily.secondary" }}
                              >
                                {method.value}
                              </Typography>
                            </Box>
                          }
                          sx={{
                            display: "flex",
                            width: "100%",
                            color: "text.primary",
                          }}
                        />
                      ))}
                    </Box>

                    <Typography
                      sx={{
                        fontFamily: "fontFamily.primary",
                        color: "primary.main",
                        mb: 1,
                      }}
                    >
                      TIPOS DE ENTREGA
                    </Typography>

                    <Box>
                      {orderTypeOptions.map((type) => (
                        <FormControlLabel
                          key={type.value}
                          control={
                            <Checkbox
                              checked={
                                Array.isArray(user.enabledOrderTypes) &&
                                user.enabledOrderTypes.includes(type.value)
                              }
                              onChange={() =>
                                toggleArrayValue(
                                  "enabledOrderTypes",
                                  type.value,
                                )
                              }
                              sx={{
                                "&.Mui-checked": { color: "primary.main" },
                              }}
                            />
                          }
                          label={
                            <Box
                              sx={{
                                display: "flex",
                                alignItems: "center",
                                gap: 1,
                              }}
                            >
                              {type.icon}
                              <Typography
                                sx={{ fontFamily: "fontFamily.secondary" }}
                              >
                                {type.value}
                              </Typography>
                            </Box>
                          }
                          sx={{
                            display: "flex",
                            width: "100%",
                            color: "text.primary",
                          }}
                        />
                      ))}
                    </Box>
                  </Box>
                )}
              </Box>

              <Box
                role="tabpanel"
                id="edit-user-panel-2"
                aria-labelledby="edit-user-tab-2"
                hidden={activeTab !== 2}
              >
                {/* HORARIOS DE TRABAJO */}
                {isRestaurant && (
                  <Box sx={{ mb: 1.5 }}>
                    <Box sx={{ display: "flex", alignItems: "center", mb: 2 }}>
                      <Typography
                        sx={{
                          fontFamily: "fontFamily.primary",
                          fontSize: "1.2rem",
                          color: "text.primary",
                          borderBottom: 1,
                          borderColor: "primary.main",
                          flexGrow: 1,
                        }}
                      >
                        HORARIOS DE TRABAJO
                      </Typography>

                      <Tooltip
                        title="Ingresa los horarios separados por comas. Ejemplo: 12:00-15:00, 19:00-23:00. Deja vacío si está cerrado."
                        arrow
                      >
                        <IconButton size="small">
                          <HelpOutlineIcon color="primary" />
                        </IconButton>
                      </Tooltip>
                    </Box>

                    {daysOfWeek.map((day) => (
                      <Box key={day}>
                        <Box sx={labelContainerStyle}>
                          <Typography sx={labelStyle}>{day}</Typography>
                        </Box>
                        <TextField
                          fullWidth
                          placeholder="Ejemplo: 12:00-15:00, 19:00-23:00"
                          value={formatWorkingHoursForDisplay(
                            user.workingHours,
                            day,
                          )}
                          onChange={(e) =>
                            handleWorkingHoursChange(day, e.target.value)
                          }
                          sx={{
                            ...textFieldStyle,
                            "& .MuiInputBase-input": {
                              padding: {
                                xs: "14px 16px",
                                sm: "16px 20px",
                                md: "20px 24px",
                              },
                            },
                          }}
                        />
                      </Box>
                    ))}
                  </Box>
                )}
              </Box>
            </Box>
          </Paper>
        </DialogContent>

        <DialogActions sx={{ display: "flex", justifyContent: "flex-end" }}>
          <Box>
            {/* BOTÓN PARA ELIMINAR USUARIO (DEV) */}
            {userState?.user?.role === "dev" && isEditing && (
              <Button
                size="small"
                onClick={() => handleDeleteUser(user.id)}
                variant="contained"
                color="error"
                sx={deleteButtonStyle}
              >
                Eliminar
              </Button>
            )}
          </Box>

          <Box
            sx={{
              display: "flex",
              flexDirection: "row",
              justifyContent: "flex-end",
              gap: 1,
            }}
          >
            <Button
              size="medium"
              onClick={resetUser}
              color="error"
              sx={cancelButtonStyle}
            >
              Cancelar
            </Button>

            <Button
              size="medium"
              onClick={handleSaveChanges}
              disabled={loadingDetails || Boolean(detailsError)}
              variant="contained"
              sx={submitButtonStyle}
            >
              Guardar Cambios
            </Button>
          </Box>
        </DialogActions>
      </Dialog>
      {AlertComponent}
    </>
  );
};

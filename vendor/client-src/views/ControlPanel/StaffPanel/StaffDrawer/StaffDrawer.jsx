import { useId, useState } from "react";

// ---- MATERIAL UI ----
import {
  Box,
  Typography,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Divider,
  Button,
  Collapse,
} from "@mui/material";
// ---- ICONS ----
import {
  Person as PersonIcon,
  Fastfood as FastfoodIcon,
  LunchDining as LunchDiningIcon,
  LocalDining as LocalDiningIcon,
  AttachMoney as AttachMoneyIcon,
  Badge as BadgeIcon,
  Category as CategoryIcon,
  ReceiptLong as ReceiptLongIcon,
  PeopleAlt as PeopleAltIcon,
  Moped as MopedIcon,
  RequestQuote as RequestQuoteIcon,
  History as HistoryIcon,
  Logout as LogoutIcon,
  ExpandLess as ExpandLessIcon,
  ExpandMore as ExpandMoreIcon,
} from "@mui/icons-material";
//------------------

// ---- LOGO ----
import lobotechLogo from "@/assets/main/lobotech-drawer.png";
// --------------

// ---- COMPONENTS ----
import { ThemeToggle } from "@/components/ThemeToggle/ThemeToggle.jsx";
import { getStaffNavigation } from "@/utils/staffNavigation.js";
// --------------------

export const StaffDrawer = ({
  user,
  activeTab,
  setActiveTab,
  onLogout,
  onCloseMobile,
}) => {
  const menuId = useId();
  const [openMenu, setOpenMenu] = useState(null);
  const handleAction = (tabIndex, menu = null) => {
    if (!getStaffNavigation(user).allowedTabs.includes(tabIndex)) return;
    setOpenMenu(menu);
    setActiveTab(tabIndex);
    onCloseMobile?.();
  };

  const getEmployeeRole = (role) => {
    if (role === "manager") return "ENCARGADO";
    if (role === "cashier") return "CAJERO";
    return role === "kitchen" ? "COCINERO" : "EMPLEADO";
  };

  const getEmployeeIcon = (role) => {
    if (role === "manager") return <BadgeIcon />;
    if (role === "cashier") return <AttachMoneyIcon />;
    return <LocalDiningIcon />;
  };

  const showRoleOptions = () => {
    const access = getStaffNavigation(user);
    if (!access.allowedTabs.length) return [];

    return [
      {
        key: "orders",
        title: access.kitchen ? "Pedidos de hoy" : "Pedidos",
        icon: <ReceiptLongIcon />,
        items: [
          { title: "Listado de pedidos", tab: 1, icon: <ReceiptLongIcon /> },
          ...(access.manager
            ? [
                {
                  title: "Auditorías de pedidos",
                  tab: 11,
                  icon: <ReceiptLongIcon />,
                },
              ]
            : []),
        ],
      },
      ...(access.catalog
        ? [
            {
              key: "products",
              title: "Carta Digital",
              icon: <FastfoodIcon />,
              items: [
                { title: "Categorías", tab: 2, icon: <CategoryIcon /> },
                { title: "Productos", tab: 21, icon: <LunchDiningIcon /> },
                {
                  title: "Personalizaciones",
                  tab: 22,
                  icon: <LocalDiningIcon />,
                },
              ],
            },
            {
              key: "loyalty",
              title: "Fidelización de Clientes",
              icon: <PeopleAltIcon />,
              items: [{ tab: 3 }],
            },
          ]
        : []),
      ...(access.manager
        ? [
            {
              key: "riders",
              title: "Cadetes",
              icon: <MopedIcon />,
              items: [
                { title: "Mis Cadetes", tab: 4, icon: <MopedIcon /> },
                {
                  title: "Cierre de turno",
                  tab: 41,
                  icon: <RequestQuoteIcon />,
                },
                {
                  title: "Historial de Cierres",
                  tab: 42,
                  icon: <HistoryIcon />,
                },
              ],
            },
          ]
        : []),
    ];
  };

  const itemSx = {
    fontFamily: "fontFamily.secondary",
    borderRadius: 2,
    mb: 0.5,
    "&.Mui-selected": {
      bgcolor: "primary.main",
      color: "text.terciary",
      "& .MuiListItemIcon-root": { color: "text.terciary" },
    },
  };

  return (
    <Box
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* CABECERA: PERFIL BREVE */}
      <Box
        sx={{
          pt: 1.5,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        <ThemeToggle size="small" showLabel />
        <Box
          sx={{
            width: { xs: "140px", sm: "180px", md: "160px" },
            flexShrink: 0, // Evita que el logo se achique
          }}
        >
          {/* CONTENEDOR DEL LOGO */}
          <Box
            component="img"
            src={lobotechLogo}
            alt="Lobotech Logo"
            sx={{
              width: "100%",
              height: "auto",
              objectFit: "contain",
              filter: "drop-shadow(0px 4px 10px rgba(0,0,0,0.05))",
            }}
          />
        </Box>
      </Box>

      {/* INFORMACIÓN DEL EMPLEADO */}
      <Divider>
        <Typography
          variant="subtitle2"
          sx={{
            fontFamily: "fontFamily.primary",
            color: "text.secondary",
            textAlign: "center",
          }}
        >
          {(
            user?.restaurant?.businessName ||
            user?.restaurant?.name ||
            user?.businessName ||
            "Mi Negocio"
          ).toUpperCase()}
        </Typography>
      </Divider>

      <Box
        sx={{
          display: "flex",
          flexDirection: "row",
          justifyContent: "center",
          gap: 1,
          mt: 2,
          mb: 2,
        }}
      >
        <Box
          sx={{
            display: "flex",
            flexDirection: "row",
            justifyContent: "center",
            gap: 1,
          }}
        >
          <PersonIcon color="primary" />

          <Typography
            variant="subtitle2"
            sx={{
              fontFamily: "fontFamily.primary",
              color: "text.primary",
              textAlign: "center",
              textTransform: "uppercase",
            }}
          >
            {user.name}
          </Typography>
        </Box>

        <Box
          sx={{
            display: "flex",
            flexDirection: "row",
            justifyContent: "center",
            gap: 1,
          }}
        >
          {getEmployeeIcon(user.staffRole)}

          <Typography
            variant="body2"
            sx={{
              fontFamily: "fontFamily.primary",
              color: "text.primary",
              textAlign: "center",
              textTransform: "uppercase",
            }}
          >
            {getEmployeeRole(user.staffRole)}
          </Typography>
        </Box>
      </Box>

      <Divider>
        <Typography
          variant="subtitle2"
          sx={{
            fontFamily: "fontFamily.primary",
            color: "text.secondary",
            lineHeight: 1.2,
          }}
        >
          STAFF PANEL
        </Typography>
      </Divider>

      <List sx={{ px: 1 }}>
        {showRoleOptions().map((menu) => {
          const expandable = menu.items.length > 1;
          const expanded = openMenu === menu.key;
          const id = `${menuId}-${menu.key}`;

          return (
            <Box component="li" key={menu.key} sx={{ mb: 0.5 }}>
              <ListItemButton
                selected={menu.items.some((item) => item.tab === activeTab)}
                onClick={() =>
                  expandable
                    ? setOpenMenu((current) =>
                        current === menu.key ? null : menu.key,
                      )
                    : handleAction(menu.items[0].tab)
                }
                aria-expanded={expandable ? expanded : undefined}
                aria-controls={expandable && expanded ? id : undefined}
                sx={itemSx}
              >
                <ListItemIcon sx={{ minWidth: 40 }}>{menu.icon}</ListItemIcon>

                <ListItemText
                  primary={menu.title}
                  primaryTypographyProps={{ fontSize: "0.9rem" }}
                />

                {expandable &&
                  (expanded ? <ExpandLessIcon /> : <ExpandMoreIcon />)}
              </ListItemButton>

              {expandable && (
                <Collapse id={id} in={expanded} timeout="auto" unmountOnExit>
                  <List component="div" disablePadding>
                    {menu.items.map((item) => (
                      <ListItemButton
                        key={item.tab}
                        selected={activeTab === item.tab}
                        onClick={() => handleAction(item.tab, menu.key)}
                        sx={{ ...itemSx, pl: 4 }}
                      >
                        <ListItemIcon sx={{ minWidth: 40 }}>
                          {item.icon}
                        </ListItemIcon>
                        <ListItemText
                          primary={item.title}
                          primaryTypographyProps={{ fontSize: "0.85rem" }}
                        />
                      </ListItemButton>
                    ))}
                  </List>
                </Collapse>
              )}
            </Box>
          );
        })}
      </List>

      {/* SECCIÓN FINAL: LOGOUT */}
      <Box sx={{ p: 2, mt: "auto" }}>
        <Button
          aria-label="Cerrar sesión"
          fullWidth
          variant="contained"
          color="error"
          startIcon={<LogoutIcon />}
          onClick={onLogout}
          sx={{
            fontFamily: "fontFamily.primary",
            borderRadius: 2,
          }}
        >
          Cerrar Sesión
        </Button>
      </Box>
    </Box>
  );
};

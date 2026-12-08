import { getProductCategoryIds } from '@/utils/productCategories.js';
import { useState, useEffect, useMemo, useCallback, useRef } from "react";

// ---- MATERIAL UI ----
import {
  Container,
  ThemeProvider,
  Typography,
  Box,
  Stack,
  useTheme,
  useMediaQuery,
  Fade,
  Paper,
} from "@mui/material";
//<--------------------

// ---- UTILS ----
import { hasSpecialTitle } from "@/utils/productUtils.js";
// ---------------

// ---- CONTEXT ----
import { useProducts } from "@/context/Products.jsx";
import { useUser } from "@/context/Users.jsx";
// <----------------

// ---- LOGO ----
import logo from "@/assets/toro-burger/logo_toro.png";
import { toroBurgerTheme } from "@/theme/Client-theme/toroBurger-theme.js";
import vacationLogo from "@/assets/toro-burger/toro-vacations.jpeg";
// <------------

// ---- FONT-AWESOME ----
import { faBurger } from "@fortawesome/free-solid-svg-icons";
// ----------------------

// ---- COMPONENTS ----
import { LoadingComponent } from "@/components/LoadingComponent/LoadingComponent.jsx";
import { MainNavBar } from "@/components/MainNavBar/MainNavBar.jsx";
import { CartNavBar } from "@/components/CartNavBar/CartNavBar.jsx";
import { FoodCard } from "@/components/FoodCard/FoodCard.jsx";
// import { FoodGridCard } from '@/components/FoodGridCard/FoodGridCard.jsx';
import { FoodDetailModal } from "@/components/FoodDetailModal/FoodDetailModal.jsx";
import { CategoryNavBar } from "@/components/CategoryNavBar/CategoryNavBar.jsx";
import { ClientProfileBanner } from "@/components/ClientProfileSection/ClientProfileBanner.jsx";
import { VacationCard } from "@/components/VacationCard/VacationCard.jsx";
// --------------------

// ---- ID DEL CLIENTE ----
const client_id = import.meta.env.VITE_API_CLIENT_TORO_BURGER_ID;
// <-----------------------

export const ToroProductsPage = () => {
  // DETECTAMOS SI EL USUARIO ESTA EN MÓVIL
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const [loading, setLoading] = useState(false);

  // ESTADO DE VACACIONES
  const [isVacation, setIsVacation] = useState(false);

  const vacation = {
    title: "DE VACACIONES",
    image: vacationLogo,
    description: "CERRADO POR VACACIONES DEL 5 AL 13 DE ENERO",
  };

  // Estados y handlers para el FoodDetailModal (centralizados aquí)
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const handleProductClick = (product) => {
    const newPrice =
      product.discount > 0
        ? Math.round(
            (product.price - (product.price * product.discount) / 100) / 100,
          ) * 100
        : Math.round(product.price);
    setSelectedProduct({
      ...product,
      price: newPrice,
    });
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setSelectedProduct(null);
  };

  const {
    productState,
    getAllProducts,
    getAllCategorys,
    clearAllProductContext,
  } = useProducts();
  const { userState } = useUser();

  // TRAEMOS LOS PRODUCTOS DEL CONTEXT
  const allProducts = useMemo(
    () => productState.products || [],
    [productState.products],
  );

  // TRAEMOS LAS CATEGORIAS DEL CONTEXT
  const allCategories = useMemo(
    () => productState.categorys || [],
    [productState.categorys],
  );

  // ORDENA LOS PRODUCTOS DENTRO DE SUS CATEGORIAS EN UN MAP
  const productsByCategoryMap = useMemo(() => {
    const map = {};

    for (const product of allProducts) {
      if (!product.status) continue;

      for (const categoryId of getProductCategoryIds(product)) {
        if (!map[categoryId]) map[categoryId] = [];
        map[categoryId].push(product);
      }
    }

    Object.values(map).forEach((products) => {
      products.sort((a, b) => {
        const aHas = hasSpecialTitle(a);
        const bHas = hasSpecialTitle(b);

        if (aHas && !bHas) return -1;
        if (!aHas && bHas) return 1;
        return 0;
      });
    });

    return map;
  }, [allProducts]);

  // MUESTRA LAS CATEGORIAS QUE CONTENGAN PRODUCTOS
  const categoriesWithProducts = useMemo(() => {
    return allCategories
      .filter((category) => productsByCategoryMap[category.id]?.length > 0)
      .sort((a, b) => a.position - b.position);
  }, [allCategories, productsByCategoryMap]);

  // INFORMACION DEL CLIENTE (RESTAURANTE)
  const clientInfo = useMemo(
    () => userState.clientUserInfo || {},
    [userState.clientUserInfo],
  );

  // ---- INFORMACIÓN HARDCODEADA PARA CADA CLIENTE ----
  const toroURL = "https://www.lobo-tech.com.ar/menu/toro-burger";

  const toroBurgerInfo = {
    title: "toro burger & beer",
    location: "Robbio 779 - 9 de Julio - Bs. As.",
    description:
      "!BIENVENIDO/A! HACE TU PEDIDO PARA RETIRAR EN EL LOCAL O PEDÍ CON ENVIO A DOMICILIO 🛵",
    socialMedia: {
      instagram: "https://www.instagram.com/toro_burger9dj/",
      share: toroURL,
    },
    orderButtonDescription: "TAKE AWAY & DELIVERY",
    extraInformation: "consultar nuestros servicios para eventos",
    extraLink: "https://forms.gle/3YUKobeF2himEcDa8",
  };
  // ----------------------------------------------------

  const isRefreshingRef = useRef(false);

  const refreshMenuData = useCallback(
    async ({ showLoader = false, clearContext = false } = {}) => {
      if (!client_id) return;
      if (isRefreshingRef.current) return;

      isRefreshingRef.current = true;

      try {
        if (showLoader) {
          setLoading(true);
        }

        if (clearContext) {
          clearAllProductContext();
        }

        await Promise.all([
          getAllProducts(client_id),
          getAllCategorys(client_id),
        ]);
      } catch (error) {
        console.error(error?.message || error || "Error al cargar el menú");
      } finally {
        isRefreshingRef.current = false;

        if (showLoader) {
          setLoading(false);
        }
      }
    },
    [clearAllProductContext, getAllProducts, getAllCategorys],
  );

  useEffect(() => {
    refreshMenuData({
      showLoader: true,
      clearContext: true,
    });
  }, [refreshMenuData]);

  useEffect(() => {
    const refreshInBackground = () => {
      refreshMenuData({
        showLoader: false,
        clearContext: false,
      });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refreshInBackground();
      }
    };

    window.addEventListener("focus", refreshInBackground);
    window.addEventListener("pageshow", refreshInBackground);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("focus", refreshInBackground);
      window.removeEventListener("pageshow", refreshInBackground);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [refreshMenuData]);

  if (loading)
    return <LoadingComponent message={"carganDO..."} theme={toroBurgerTheme} />;

  return (
    <ThemeProvider theme={toroBurgerTheme}>
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          width: "100%",
          minHeight: "100vh",
          position: "relative",
          bgcolor: "background.main",
        }}
      >
        <MainNavBar
          customIcon={faBurger}
          title={"toro burger & beer"}
          restaurantId={client_id}
        />

        {/* CLIENT PROFILE */}
        <ClientProfileBanner
          logo={logo}
          clientInformation={toroBurgerInfo}
          clientWorkingHours={clientInfo.workingHours}
          clientURL={toroURL}
        />

        {/* CATEGORY NAVBAR */}
        <CategoryNavBar categories={categoriesWithProducts} />

        {/* PRODUCT CARDS */}
        {isVacation ? (
          <Container
            sx={{
              py: { xs: 2, sm: 4 },
              px: { xs: 1, sm: 2, md: 3 },
              maxWidth: { xs: "100%", sm: "95%", lg: "1200px" },
            }}
          >
            <VacationCard info={vacation} image={vacationLogo} />
          </Container>
        ) : (
          <Container
            sx={{
              py: { xs: 2, sm: 4 },
              px: { xs: 1, sm: 2, md: 3 },
              maxWidth: { xs: "100%", sm: "95%", lg: "1200px" },
            }}
          >
            {categoriesWithProducts?.length > 0 &&
              categoriesWithProducts.map((category) => {
                const products = productsByCategoryMap[category.id] || [];
                return (
                  <Fade key={category.id} in={true} timeout={500}>
                    <Paper
                      id={`category-${category.id}`}
                      elevation={1}
                      sx={{
                        mb: 4,
                        borderRadius: 2,
                        overflow: "hidden",
                        transition: "all 0.3s ease",
                        bgcolor: "transparent",
                        border: 2,
                        borderColor: "primary.main",
                      }}
                    >
                      {/* TÍTULO DE CATEGORÍA */}
                      <Box
                        sx={{
                          bgcolor: "primary.main",
                          p: { xs: 1.5, sm: 2 },
                          position: "relative",
                          borderBottom: "1px solid",
                          borderColor: "primary.main",
                        }}
                      >
                        <Typography
                          variant={isMobile ? "h5" : "h4"}
                          sx={{
                            fontFamily: "fontFamily.primary",
                            bgcolor: "primary.main",
                            color: "text.secondary",
                            textAlign: "center",
                            display: "block",
                            padding: "8px",
                          }}
                        >
                          {category.name}
                        </Typography>
                      </Box>

                      <Box sx={{ p: { xs: 1.5, sm: 2.5 } }}>
                        <Stack spacing={2}>
                          {products.map((product) => (
                            <Box key={product.id}>
                              <FoodCard
                                product={product}
                                imageDefault={logo}
                                onProductClick={handleProductClick}
                              />
                            </Box>
                          ))}
                        </Stack>
                      </Box>
                    </Paper>
                  </Fade>
                );
              })}
          </Container>
        )}

        {/* NAVBAR DEL CARRITO */}
        <CartNavBar linkToCart={"/menu/toro-burger/cart"} />

        {selectedProduct && (
          <FoodDetailModal
            open={modalOpen}
            onClose={handleCloseModal}
            product={selectedProduct}
            imageDefault={logo}
          />
        )}
      </Box>
    </ThemeProvider>
  );
};

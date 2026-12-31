import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import _ from "lodash";

// ---- Logo ----
import mainLogo from "@/assets/main/logo-white.png";
// --------------

// ---- MATERIAL UI ----
import {
  Typography,
  Box,
  Button,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  Select,
  MenuItem,
  IconButton,
  useTheme,
} from "@mui/material";
// ICONS
import {
  Add as AddIcon,
  Close as CloseIcon,
  Pending as PendingIcon,
  FactCheck as FactCheckIcon,
  DeliveryDining as DeliveryDiningIcon,
  CheckCircle as CheckCircleIcon,
  Cancel as CancelIcon,
} from "@mui/icons-material";
// ----------------------

// ---- CONTEXT ----
import { useUser } from "@/context/Users.jsx";
import { useOrders } from "@/context/Orders.jsx";
import { useProducts } from "@/context/Products.jsx";
// -----------------

// ---- COMPONENTS ----
import { LoadingComponent } from "@/components/LoadingComponent/LoadingComponent.jsx";
import { ConfirmDialogClose } from "@/components/ConfirmDialogClose/ConfirmDialogClose.jsx";
import { useThermalPrinter } from "../ModalEditOrder/PrinterConfig/useThermalPrinter.js";
import { ModalSelectProducts } from "../ModalEditOrder/ModalSelectProducts/ModalSelectProducts.jsx";
import { ModalProductCustomization } from "@/components/PanelComponents/ModalProductCustomization/ModalProductCustomization.jsx";
import { OrderSummary } from "./OrderSummary/OrderSummary.jsx";
import { ClientSearchModal } from "./ClientSearchModal/ClientSearchModal.jsx";
import { ClientInfoTab } from "./ClientInfoTab/ClientInfoTab.jsx";
import { ModalConfirmOrderPaid } from "../ModalConfirmOrderPaid/ModalConfirmOrderPaid.jsx";
// --------------------

// ---- TABS ----
import { OrderDetailsTab } from "./OrderDetailsTab/OrderDetailsTab.jsx";
// ------------------

// ---- UTILS ----
import { getDateNowDayjs } from "@/utils/clientWorking.js";
import { buildOrderKitchenPrinterHtml } from "@/utils/printTemplates/orderKitchenTemplate.js";
import { buildOrderTicketPrinterHtml } from "@/utils/printTemplates/orderTicketTemplate.js";
import { getProductOptionsForUI } from "@/utils/migrateCustomOptions.js";
import {
  buildCartProductForEditing,
  findCartProduct,
  replaceCustomizedCartItem,
} from "@/utils/cartProductEditing.js";
import {
  cleanMoneyValue,
  calculateFinalProductPrice,
  calculateProductTotals,
  calculateDiscount,
  calculateFinalTotal,
} from "@/utils/orderCalculations.js";
import { hasOrderPermission } from "@/utils/orderEditRules.js";
import { getAvailablePaymentMethods } from "@/utils/components/PaymentUtils.jsx";
import { isTakeawayOrderType } from "@/utils/orderTypes.js";
// ---------------

const getStatusForOrderType = (orderType, fallbackStatus) => {
  if (orderType === "RETIRO EN LOCAL") return "EN PREPARACIÓN";
  if (isTakeawayOrderType(orderType)) return "FINALIZADO";
  if (orderType === "DELIVERY") return "EN ENVIO";

  return fallbackStatus === "FINALIZADO"
    ? "PENDIENTE A CONFIRMAR"
    : fallbackStatus;
};

const shouldPrintCustomerTicket = (orderType) =>
  isTakeawayOrderType(orderType) || orderType === "DELIVERY";

const shouldPrintKitchenTicket = (orderType) =>
  isTakeawayOrderType(orderType) ||
  ["RETIRO EN LOCAL", "DELIVERY"].includes(orderType);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const ModalCreateOrder = ({
  show,
  onClose,
  showAlert,
  refreshOrders,
  cashRegisterId = null,
}) => {
  const theme = useTheme();
  const [loading, setLoading] = useState(false);

  // REFERENCES
  const initializedOpenRef = useRef(false);

  const { userState } = useUser();
  const { addOrder, filterOrderByDate } = useOrders();
  const { productState } = useProducts();
  const { printHtml } = useThermalPrinter();

  const [showPaymentConfirmation, setShowPaymentConfirmation] = useState(false);
  const currentUser = useMemo(() => userState?.user || {}, [userState?.user]);
  const canCreateOrder = hasOrderPermission(currentUser, "create");
  const canMarkPaid = hasOrderPermission(currentUser, "markPaid");

  const availablePaymentMethods = useMemo(
    () => getAvailablePaymentMethods(currentUser),
    [currentUser],
  );

  const isStaff = currentUser?.role === "staff";
  const canSearchClients =
    !isStaff || currentUser?.permissions?.clients?.read === true;

  const restaurantId = useMemo(() => {
    if (isStaff) return currentUser?.restaurantId || "";
    return currentUser?.id || "";
  }, [isStaff, currentUser?.id, currentUser?.restaurantId]);

  const restaurantData = useMemo(() => {
    if (isStaff) return currentUser?.restaurant || {};
    return currentUser || {};
  }, [isStaff, currentUser]);

  const restaurantName = useMemo(() => {
    return restaurantData?.businessName || restaurantData?.name || "LOCAL";
  }, [restaurantData]);

  const restaurantLogo = useMemo(() => {
    return restaurantData?.businessLogoUrl || "";
  }, [restaurantData]);

  const [modalState, setModalState] = useState({
    clientsData: false,
  });
  // ABRIR/CERRAR MODALES
  const toggleModal = (modal, value) => {
    setModalState((prevState) => ({ ...prevState, [modal]: value }));
  };

  const availableProducts = useMemo(
    () =>
      (productState.allProducts || []).filter(
        (product) => product.status !== false,
      ),
    [productState.allProducts],
  );

  const [order, setOrder] = useState({
    userId: null,
    restaurantId: "",
    restaurantName: "",
    tableid: "",
    cartItems: [],
    totalRewardPoints: 0,
    totalRedeemPoints: 0,
    deliverycost: 0,
    discount: 0,
    discountamount: 0,
    totalAmount: 0,
    paymentMethod: availablePaymentMethods[0]?.value || "",
    clientEmail: "",
    clientName: "",
    deliveryAddress: "",
    contactPhone: "",
    orderType: "",
    comentary: "",
    status: "PENDIENTE A CONFIRMAR",
  });
  const [orderCopy, setOrderCopy] = useState(null);
  const [showConfirmClose, setShowConfirmClose] = useState(false);

  const handleConfirmModalClose = (confirmation) => {
    if (confirmation) {
      setLoading(false);
      setOrder({
        userId: null,
        restaurantId: "",
        restaurantName: "",
        tableid: "",
        cartItems: [],
        totalRewardPoints: 0,
        totalRedeemPoints: 0,
        deliverycost: 0,
        discount: 0,
        discountamount: 0,
        totalAmount: 0,
        paymentMethod: availablePaymentMethods[0]?.value || "",
        clientEmail: "",
        clientName: "",
        deliveryAddress: "",
        contactPhone: "",
        orderType: "",
        comentary: "",
        status: "PENDIENTE A CONFIRMAR",
      });
      setShowProductSelector(false);
      setProductSelectorFirstStep(false);
      setEditingProductIndex(null);
      setEditingProduct(null);
      setOrderCopy(null);
      onClose();
    }
    setShowConfirmClose(false);
  };

  const resolvedOrderStatus = useMemo(() => {
    return getStatusForOrderType(order.orderType, order.status);
  }, [order.orderType, order.status]);

  const hasChanges = useMemo(() => {
    if (!orderCopy) return false;
    const omitFields = [
      "totalAmount",
      "totalRewardPoints",
      "totalRedeemPoints",
      "discountamount",
    ];

    return !_.isEqual(_.omit(order, omitFields), _.omit(orderCopy, omitFields));
  }, [order, orderCopy]);

  const handleClose = useCallback(() => {
    if (hasChanges) {
      setShowConfirmClose(true);
    } else {
      onClose();
    }
  }, [hasChanges, onClose]);

  const [ignoreEmail, setIgnoreEmail] = useState(false);
  const DEFAULT_EMAIL = "lobotech.bb@gmail.com";

  const handleIgnoreEmail = (e) => {
    const checked = e.target.checked;
    setIgnoreEmail(checked);

    setOrder((prev) => ({
      ...prev,
      userId: checked ? null : prev.userId,
      clientEmail: checked ? DEFAULT_EMAIL : "",
    }));
  };

  const handleSelectClient = useCallback((client) => {
    if (!client?.id) return;
    setIgnoreEmail(false);

    setOrder((prev) => ({
      ...prev,
      userId: client.id,
      clientName: client.name || "",
      clientEmail: client.email || "",
      contactPhone: client.phone || "SIN ESPECIFICAR",
      deliveryAddress:
        client.deliveryAddress || prev.deliveryAddress || "SIN ESPECIFICAR",
    }));
  }, []);

  const [isDiscount, setIsDiscount] = useState("SIN DESCUENTO");

  // Estados para la interfaz
  const [showProductSelector, setShowProductSelector] = useState(false);
  const [productSelectorFirstStep, setProductSelectorFirstStep] =
    useState(false);

  const [editingProductIndex, setEditingProductIndex] = useState(null);
  const [editingProduct, setEditingProduct] = useState(null);

  const handleCloseProductSelector = () => {
    setShowProductSelector(false);
    setProductSelectorFirstStep(false);
    setEditingProductIndex(null);
    setEditingProduct(null);
  };

  const handleOpenProductSelector = () => {
    setProductSelectorFirstStep(false);
    setShowProductSelector(true);
  };

  const handleContinueProductSelection = () => {
    if (order.cartItems.length === 0) {
      showAlert("Debe seleccionar al menos un producto", "warning");
      return;
    }

    setShowProductSelector(false);
    setProductSelectorFirstStep(false);
  };

  // Estados para el pedido
  const statusOptions = [
    {
      value: "PENDIENTE A CONFIRMAR",
      color: "warning",
      icon: <PendingIcon sx={{ color: "#ff9800" }} />,
    },
    {
      value: "EN PREPARACIÓN",
      color: "info",
      icon: <FactCheckIcon sx={{ color: "#2196f3" }} />,
    },
    {
      value: "EN ENVIO",
      color: "secondary",
      icon: <DeliveryDiningIcon sx={{ color: "#9c27b0" }} />,
    },
    {
      value: "FINALIZADO",
      color: "success",
      icon: <CheckCircleIcon sx={{ color: "#4caf50" }} />,
    },
    {
      value: "CANCELADO",
      color: "error",
      icon: <CancelIcon sx={{ color: "#f44336" }} />,
    },
  ];

  // ✅ CALCULAR TOTALES AUTOMÁTICAMENTE
  const calculatedProductTotals = useMemo(() => {
    return calculateProductTotals(order.cartItems);
  }, [order.cartItems]);

  // ✅ CALCULAR EL DESCUENTO
  const calculatedDiscount = useMemo(() => {
    if (isDiscount === "MONTO") {
      return {
        discountamount: cleanMoneyValue(order.discountamount).toNumber(),
        discountPercentage: 0,
      };
    } else if (isDiscount === "SIN DESCUENTO") {
      return {
        discountamount: 0,
        discountPercentage: 0,
      };
    } else {
      const cleanedDiscount = Number(order.discount);
      return calculateDiscount(
        calculatedProductTotals.subtotalProducts,
        cleanedDiscount,
      );
    }
  }, [
    calculatedProductTotals.subtotalProducts,
    order.discount,
    order.discountamount,
    isDiscount,
  ]);

  // Calcular el total con descuento y costo de delivery.
  const finalOrderTotal = useMemo(() => {
    const delivery = cleanMoneyValue(order.deliverycost).toNumber(); //✅ Usar deliverycost

    return calculateFinalTotal(
      calculatedProductTotals.subtotalProducts,
      calculatedDiscount.discountamount,
      0,
      delivery,
    );
  }, [
    calculatedProductTotals.subtotalProducts,
    calculatedDiscount.discountamount,
    order.deliverycost,
  ]);

  // ✅ ACTUALIZAR TOTALES CUANDO CAMBIAN LOS PRODUCTOS O DESCUENTO
  useEffect(() => {
    setOrder((prev) => ({
      ...prev,
      totalAmount: finalOrderTotal,
      totalRewardPoints: calculatedProductTotals.totalRewardPoints,
      totalRedeemPoints: calculatedProductTotals.totalRedeemPoints,
      discountamount: calculatedDiscount.discountamount,
      discount: calculatedDiscount.discountPercentage,
    }));
  }, [
    finalOrderTotal,
    calculatedProductTotals,
    calculatedDiscount.discountamount,
    calculatedDiscount.discountPercentage,
  ]);

  // Obtener el color del estado actual
  const getStatusColor = (status) => {
    const statusOption = statusOptions.find(
      (option) => option.value === status,
    );
    return statusOption ? statusOption.color : "default";
  };

  // ✅ MANEJAR CAMBIOS EN CAMPOS BÁSICOS
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (name === "deliverycost" || name === "discountamount") {
      if (value === "" || /^\d*\.?\d*$/.test(value)) {
        const parsedValue = Number(value);
        setOrder((prev) => ({ ...prev, [name]: parsedValue }));
      }
      return;
    }

    // ✅ NUEVO: Manejar campo de descuento en %
    if (name === "discount") {
      if (value === "" || /^\d*\.?\d*$/.test(value)) {
        const parsedValue = Number(value);
        if (!isNaN(parsedValue) && parsedValue >= 0 && parsedValue <= 100) {
          setOrder((prev) => ({
            ...prev,
            discount: parsedValue,
          }));
        }
      }
      return;
    }

    if (name === "clientEmail") {
      setOrder((prev) => ({
        ...prev,
        clientEmail: value,
        userId: null,
      }));

      return;
    }

    setOrder((prev) => ({ ...prev, [name]: value }));
  };

  const handleDiscountChange = (discountType) => {
    setIsDiscount(discountType);
    if (discountType === "SIN DESCUENTO") {
      setOrder((prev) => ({
        ...prev,
        discount: 0,
        discountamount: 0,
      }));
    } else if (discountType === "PORCENTAJE") {
      setOrder((prev) => ({
        ...prev,
        discountamount: 0,
      }));
    } else if (discountType === "MONTO") {
      setOrder((prev) => ({
        ...prev,
        discount: 0,
      }));
    }
  };

  // ✅ AGREGAR PRODUCTO AL PEDIDO
  const handleAddProduct = (productWithCustomizations) => {
    const finalPrice = calculateFinalProductPrice(productWithCustomizations);

    const newItem = {
      ...productWithCustomizations,
      productId:
        productWithCustomizations.productId || productWithCustomizations.id,
      price: finalPrice,
      quantity: 1,
    };

    setOrder((prev) => ({
      ...prev,
      cartItems: [...prev.cartItems, newItem],
    }));

    if (!productSelectorFirstStep) {
      setShowProductSelector(false);
    }

    showAlert("Producto agregado al pedido", "success");
  };

  const closeProductEditor = () => {
    setEditingProductIndex(null);
    setEditingProduct(null);
  };

  const handleProductModified = (modifiedProduct) => {
    if (editingProductIndex === null) return;

    setOrder((prev) => ({
      ...prev,
      cartItems: replaceCustomizedCartItem(
        prev.cartItems,
        editingProductIndex,
        modifiedProduct,
      ),
    }));

    closeProductEditor();
    showAlert("Producto modificado en el pedido", "success");
  };

  const handleEditProduct = (item, index) => {
    const originalProduct = findCartProduct(availableProducts, item);

    if (!originalProduct) {
      showAlert(
        "No se encontró el producto original para modificar",
        "warning",
      );
      return;
    }

    if (
      !getProductOptionsForUI(originalProduct).length &&
      !originalProduct.allowComment
    ) {
      showAlert(
        "Este producto no tiene opciones ni comentarios habilitados",
        "info",
      );
      return;
    }

    setEditingProductIndex(index);
    setEditingProduct(buildCartProductForEditing(originalProduct, item));
  };

  // ✅ MODIFICAR CANTIDAD DE PRODUCTO
  const handleQuantityChange = (index, newQuantity) => {
    if (newQuantity < 1) return;

    setOrder((prev) => ({
      ...prev,
      cartItems: prev.cartItems.map((item, i) =>
        i === index ? { ...item, quantity: newQuantity } : item,
      ),
    }));
  };

  // ✅ ELIMINAR PRODUCTO DEL PEDIDO
  const handleRemoveProduct = (index) => {
    setOrder((prev) => ({
      ...prev,
      cartItems: prev.cartItems.filter((_, i) => i !== index),
    }));
    showAlert("Producto eliminado del pedido", "info");
  };

  const getOrderIndexFromToday = useCallback(
    async (savedOrder) => {
      try {
        const today = getDateNowDayjs();
        let refreshedOrders = [];

        for (let attempt = 0; attempt < 3; attempt += 1) {
          refreshedOrders = await filterOrderByDate(
            today.day,
            today.month,
            today.year,
            restaurantId,
          );
          const globalIndex = refreshedOrders.findIndex(
            (item) => item.id === savedOrder?.id,
          );

          if (globalIndex >= 0) {
            const matchedOrder = refreshedOrders[globalIndex];

            return (
              matchedOrder?.dailyOrderNumber ||
              savedOrder?.dailyOrderNumber ||
              refreshedOrders.length - globalIndex
            );
          }

          if (attempt < 2) await wait(350);
        }

        return (
          savedOrder?.dailyOrderNumber ||
          savedOrder?.orderIndex ||
          savedOrder?.orderNumber ||
          savedOrder?.number ||
          refreshedOrders.length ||
          undefined
        );
      } catch (error) {
        console.error("No se pudo obtener el numero del pedido:", error);
        return (
          savedOrder?.dailyOrderNumber ||
          savedOrder?.orderIndex ||
          savedOrder?.orderNumber ||
          savedOrder?.number
        );
      }
    },
    [restaurantId, filterOrderByDate],
  );

  const tryPrintOrderDocument = useCallback(
    async (label, type, html) => {
      try {
        const result = await printHtml(type, html);

        if (result?.printed) return true;

        const skippedReason =
          result?.reason === "no-printer"
            ? "no hay impresoras conectadas"
            : "se cancelo o no se completo la impresion";
        showAlert(`${label}: ${skippedReason}`, "info");
        return false;
      } catch (error) {
        console.error(error);
        showAlert(`${label}: no se pudo imprimir`, "info");
        return false;
      }
    },
    [printHtml, showAlert],
  );

  const printCreatedOrder = useCallback(
    async (createdOrder) => {
      const isLocalWaiting = isTakeawayOrderType(createdOrder.orderType);
      const ticketOptions = isLocalWaiting
        ? {
            variant: "local-order",
            hideEmptyClientContact: true,
          }
        : {};

      if (shouldPrintCustomerTicket(createdOrder.orderType)) {
        await tryPrintOrderDocument(
          "Ticket del cliente",
          "ticket",
          buildOrderTicketPrinterHtml(createdOrder, ticketOptions),
        );
      }

      if (shouldPrintKitchenTicket(createdOrder.orderType)) {
        await tryPrintOrderDocument(
          "Comanda de cocina",
          "kitchen",
          buildOrderKitchenPrinterHtml(createdOrder),
        );
      }
    },
    [tryPrintOrderDocument],
  );

  const handleCreateOrder = useCallback(
    async ({ payments = undefined, paymentConfirmed = false } = {}) => {
      if (loading) return;

      if (!canCreateOrder) {
        showAlert("No tienes permisos para crear pedidos", "warning");
        return;
      }

      if (!order.status) {
        showAlert("Debe seleccionar un estado para el pedido", "warning");
        return;
      }

      if (order.cartItems.length === 0) {
        showAlert("El pedido debe tener al menos un producto", "warning");
        return;
      }

      if (!order.clientEmail.trim()) {
        showAlert("El email del cliente es requerido", "warning");
        return;
      }

      if (!order.orderType) {
        showAlert("Debe seleccionar un tipo de entrega", "warning");
        return;
      }

      if (isStaff && !cashRegisterId) {
        showAlert(
          "Debes seleccionar una caja operativa antes de crear el pedido",
          "warning",
        );
        return;
      }

      if (
        !availablePaymentMethods.some(
          (method) => method.value === order.paymentMethod,
        )
      ) {
        showAlert(
          "Seleccioná un método de pago habilitado para el local",
          "warning",
        );
        return;
      }

      const shouldCreatePaid = isTakeawayOrderType(order.orderType);
      const isZeroTotal = Math.round(Number(finalOrderTotal || 0) * 100) === 0;

      if (shouldCreatePaid && !canMarkPaid) {
        showAlert(
          "No tienes permisos para registrar el pago del pedido",
          "warning",
        );
        return;
      }

      if (
        shouldCreatePaid &&
        !isZeroTotal &&
        order.paymentMethod === "SIN ESPECIFICAR"
      ) {
        showAlert(
          "Debes seleccionar un método de pago concreto antes de cobrar",
          "warning",
        );
        return;
      }

      if (
        shouldCreatePaid &&
        order.paymentMethod === "COMBINADO" &&
        !isZeroTotal &&
        !paymentConfirmed
      ) {
        setShowPaymentConfirmation(true);
        return;
      }

      setLoading(true);
      try {
        const createData = {
          userId: order.userId || null,
          restaurantId,
          restaurantName,
          businessName: restaurantName || "LOCAL",
          businessLogoUrl: restaurantLogo,
          cartItems: order.cartItems,
          totalRewardPoints: calculatedProductTotals.totalRewardPoints,
          totalRedeemPoints: calculatedProductTotals.totalRedeemPoints,
          deliverycost: cleanMoneyValue(order.deliverycost).toNumber(),
          discount: Number(order.discount) || 0.0,
          discountamount: calculatedDiscount.discountamount,
          totalAmount: order.totalAmount,
          paymentMethod: order.paymentMethod,
          clientEmail: order.clientEmail,
          clientName:
            order.clientName.trim() !== ""
              ? order.clientName
              : "SIN ESPECIFICAR",
          deliveryAddress:
            order.deliveryAddress.trim() !== ""
              ? order.deliveryAddress
              : "SIN ESPECIFICAR",
          contactPhone:
            order.contactPhone.trim() !== ""
              ? order.contactPhone
              : "SIN ESPECIFICAR",
          orderType: order.orderType,
          comentary: order.comentary,
          status: resolvedOrderStatus,
          cashRegisterId: cashRegisterId || null,
          isPaid: shouldCreatePaid,
          ...(shouldCreatePaid &&
            order.paymentMethod === "COMBINADO" && {
              payments,
            }),
          ticketVariant: isTakeawayOrderType(order.orderType)
            ? "local-order"
            : undefined,
        };

        const savedOrder = await addOrder(createData);
        const orderIndex = await getOrderIndexFromToday(savedOrder);

        const createdOrder = {
          ...createData,
          ...savedOrder,
          orderIndex,
          orderNumber: orderIndex,
          number: orderIndex,
          ticketVariant: isTakeawayOrderType(order.orderType)
            ? "local-order"
            : undefined,
        };

        await printCreatedOrder(createdOrder);

        showAlert("Pedido creado correctamente!", "success");
        setShowPaymentConfirmation(false);
        await refreshOrders?.();
        onClose();
      } catch (error) {
        const errorMessage =
          typeof error === "string"
            ? error
            : error?.message || "Error desconocido";
        showAlert(errorMessage, "error");
      } finally {
        setLoading(false);
      }
    },
    [
      canMarkPaid,
      resolvedOrderStatus,
      loading,
      canCreateOrder,
      isStaff,
      order,
      availablePaymentMethods,
      restaurantId,
      restaurantName,
      restaurantLogo,
      cashRegisterId,
      calculatedDiscount.discountamount,
      calculatedProductTotals.totalRedeemPoints,
      calculatedProductTotals.totalRewardPoints,
      getOrderIndexFromToday,
      showAlert,
      onClose,
      addOrder,
      printCreatedOrder,
      refreshOrders,
    ],
  );

  useEffect(() => {
    if (!show || !availablePaymentMethods.length) return;

    setOrder((current) =>
      current.paymentMethod
        ? current
        : {
            ...current,
            paymentMethod: availablePaymentMethods[0].value,
          },
    );
  }, [show, availablePaymentMethods]);

  useEffect(() => {
    if (!show) {
      initializedOpenRef.current = false;
      return;
    }

    if (initializedOpenRef.current) return;
    initializedOpenRef.current = true;

    const initialOrder = {
      userId: null,
      restaurantId,
      restaurantName,
      tableid: "",
      cartItems: [],
      totalRewardPoints: 0,
      totalRedeemPoints: 0,
      deliverycost: 0,
      discount: 0,
      discountamount: 0,
      totalAmount: 0,
      paymentMethod: availablePaymentMethods[0]?.value || "",
      clientEmail: "",
      clientName: "",
      deliveryAddress: "",
      contactPhone: "",
      orderType: "",
      comentary: "",
      status: "PENDIENTE A CONFIRMAR",
    };

    setOrder(initialOrder);
    setOrderCopy(_.cloneDeep(initialOrder));
    setIsDiscount("SIN DESCUENTO");
    setProductSelectorFirstStep(true);
    setShowProductSelector(true);
    setEditingProductIndex(null);
    setEditingProduct(null);
  }, [show, restaurantId, restaurantName, availablePaymentMethods]);

  if (loading) return <LoadingComponent message={"Creando pedido..."} />;

  return (
    <>
      <Dialog
        open={show}
        onClose={handleClose}
        maxWidth="xl"
        fullWidth
        PaperProps={{
          elevation: 0,
          sx: {
            width: "min(1360px, calc(100vw - 28px))",
            height: { lg: "calc(100dvh - 28px)" },
            maxHeight: "calc(100dvh - 28px)",
            borderRadius: "10px",
            overflow: "hidden",
            bgcolor: "background.default",
            background:
              theme.palette.mode === "dark"
                ? "linear-gradient(180deg, #212529 0%, #2c3034 100%)"
                : "linear-gradient(180deg, #edede9 0%, #f8f9fa 100%)",
            border: "1px solid",
            borderColor: "rgba(184, 182, 186, 0.22)",
            boxShadow: "0 28px 90px rgba(0, 0, 0, 0.45)",
          },
        }}
      >
        <DialogTitle
          sx={{
            bgcolor: "background.main",
            borderBottom: "1px solid",
            borderColor: "rgba(184, 182, 186, 0.18)",
            p: { xs: 1, md: 1.5 },
          }}
        >
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 2,
            }}
          >
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: { xs: 1, sm: 1.5 },
                minWidth: 0,
              }}
            >
              <Box
                sx={{
                  width: { xs: 28, sm: 30 },
                  height: { xs: 28, sm: 30 },
                  borderRadius: "8px",
                  border: "1px solid",
                  borderColor: "rgba(184, 182, 186, 0.22)",
                  display: "grid",
                  placeItems: "center",
                  color: "primary.main",
                  bgcolor: "rgba(255, 255, 255, 0.03)",
                  flexShrink: 0,
                }}
              >
                <AddIcon />
              </Box>

              <Typography
                sx={{
                  fontFamily: "fontFamily.primary",
                  color: "text.primary",
                  fontSize: { xs: "13px", sm: "20px" },
                  lineHeight: 1,
                  whiteSpace: { xs: "normal", sm: "nowrap" },
                }}
              >
                CREAR NUEVO PEDIDO
              </Typography>

              <FormControl
                size="small"
                sx={{
                  minWidth: { xs: 145, sm: 205 },
                  display: { xs: "none", sm: "block" },
                  "& .MuiOutlinedInput-root": {
                    borderRadius: "999px",
                    bgcolor: "primary.main",
                    color: "text.terciary",
                    fontFamily: "fontFamily.primary",
                    fontSize: "13px",
                    minHeight: 34,
                    "& fieldset": { borderColor: "primary.main" },
                    "&:hover fieldset": { borderColor: "primary.light" },
                    "&.Mui-focused fieldset": { borderColor: "primary.light" },
                  },
                  "& .MuiSelect-icon": { color: "text.terciary" },
                }}
              >
                <Select
                  name="status"
                  value={order.status}
                  onChange={handleInputChange}
                  renderValue={(value) => value}
                >
                  {statusOptions.map((status) => (
                    <MenuItem key={status.value} value={status.value}>
                      <Box
                        sx={{ display: "flex", alignItems: "center", gap: 1 }}
                      >
                        {status.icon}
                        <Typography sx={{ fontFamily: "fontFamily.terciary" }}>
                          {status.value}
                        </Typography>
                      </Box>
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <Chip
                label={order.status}
                color={getStatusColor(order.status)}
                size="small"
                sx={{
                  display: { xs: "inline-flex", sm: "none" },
                  fontFamily: "fontFamily.primary",
                  color: "text.terciary",
                }}
              />
            </Box>

            <IconButton
              onClick={handleClose}
              size="small"
              sx={{ color: "text.secondary", flexShrink: 0 }}
            >
              <CloseIcon fontSize="medium" />
            </IconButton>
          </Box>
        </DialogTitle>

        <DialogContent
          sx={{
            p: 1.5,
            bgcolor: "background.default",
            overflow: { xs: "auto", lg: "hidden" },
            minHeight: 0,
          }}
        >
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "minmax(0, 1fr)",
                lg: "minmax(0, 1.55fr) minmax(0, 1fr)",
              },
              p: 1,
              gap: 2,
              height: { lg: "100%" },
              minHeight: 0,
            }}
          >
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                gap: 1.5,
                minWidth: 0,
                minHeight: 0,
                overflowY: { lg: "auto" },
                pr: { lg: 0.5 },
              }}
            >
              <ClientInfoTab
                order={order}
                handleInputChange={handleInputChange}
                ignoreEmail={ignoreEmail}
                handleIgnoreEmail={handleIgnoreEmail}
                canSearchClients={canSearchClients}
                onSearchClient={() => {
                  if (!canSearchClients) {
                    showAlert(
                      "No tienes permisos para consultar clientes",
                      "warning",
                    );
                    return;
                  }
                  toggleModal("clientsData", true);
                }}
              />

              <OrderDetailsTab
                order={order}
                setOrder={setOrder}
                handleInputChange={handleInputChange}
                isDiscount={isDiscount}
                handleDiscountChange={handleDiscountChange}
                availablePaymentMethods={availablePaymentMethods}
              />
            </Box>

            <OrderSummary
              order={order}
              calculatedProductTotals={calculatedProductTotals}
              calculatedDiscount={calculatedDiscount}
              finalOrderTotal={finalOrderTotal}
              onAddProduct={handleOpenProductSelector}
              onEditProduct={handleEditProduct}
              onQuantityChange={handleQuantityChange}
              onRemoveProduct={handleRemoveProduct}
            />
          </Box>
        </DialogContent>

        <DialogActions
          sx={{
            justifyContent: "flex-end",
            gap: 1.5,
            p: { xs: 1, md: 1.5 },
            bgcolor: "background.main",
            borderTop: "1px solid",
            borderColor: "rgba(184, 182, 186, 0.18)",
          }}
        >
          <Button
            onClick={handleClose}
            variant="outlined"
            startIcon={<CloseIcon />}
            sx={{
              fontFamily: "fontFamily.primary",
              color: "text.primary",
              borderColor: "rgba(184, 182, 186, 0.35)",
              borderRadius: "8px",
              minWidth: { xs: 130, sm: 170 },
              "&:hover": {
                borderColor: "primary.main",
                bgcolor: "rgba(245, 166, 35, 0.06)",
              },
            }}
          >
            CANCELAR
          </Button>

          <Button
            variant="contained"
            startIcon={<CheckCircleIcon />}
            color="primary"
            disabled={loading || order.cartItems.length === 0}
            onClick={() => handleCreateOrder()}
            sx={{
              fontFamily: "fontFamily.primary",
              color: "text.terciary",
              borderRadius: "8px",
              minWidth: { xs: 150, sm: 190 },
              boxShadow: "0 8px 20px rgba(245, 166, 35, 0.25)",
            }}
          >
            CREAR PEDIDO
          </Button>
        </DialogActions>
      </Dialog>

      {showConfirmClose && (
        <ConfirmDialogClose
          showConfirmClose={showConfirmClose}
          setShowConfirmClose={setShowConfirmClose}
          handleConfirmModalClose={handleConfirmModalClose}
        />
      )}

      {/* ✅ MODAL PARA SELECCIONAR PRODUCTOS */}
      {showProductSelector && (
        <ModalSelectProducts
          open={showProductSelector}
          onClose={handleCloseProductSelector}
          onSelectProduct={handleAddProduct}
          products={availableProducts}
          initialSelectionMode={productSelectorFirstStep}
          cartItems={order.cartItems}
          onEditProduct={handleEditProduct}
          onUpdateQuantity={handleQuantityChange}
          onRemoveProduct={handleRemoveProduct}
          onContinue={handleContinueProductSelection}
        />
      )}

      {editingProduct && (
        <ModalProductCustomization
          open
          product={editingProduct}
          imageDefault={restaurantLogo || mainLogo}
          editing
          onClose={closeProductEditor}
          onProductCustomized={handleProductModified}
        />
      )}

      {/* MODAL DE MOSTRAR CLIENTES */}
      {modalState.clientsData && (
        <ClientSearchModal
          show={modalState.clientsData}
          handleClose={() => toggleModal("clientsData", false)}
          restaurantId={restaurantId}
          onSelectClient={handleSelectClient}
        />
      )}

      <ModalConfirmOrderPaid
        open={showPaymentConfirmation}
        order={{
          ...order,
          status: resolvedOrderStatus,
          totalAmount: finalOrderTotal,
        }}
        displayID="NUEVO"
        loading={loading}
        onClose={() => setShowPaymentConfirmation(false)}
        onConfirm={(payments) =>
          handleCreateOrder({
            payments,
            paymentConfirmed: true,
          })
        }
        enabledPaymentMethods={availablePaymentMethods.map(
          (method) => method.value,
        )}
      />
    </>
  );
};

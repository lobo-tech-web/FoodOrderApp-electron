// ---- Material UI ----
import {
  Box,
  Checkbox,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
// ---------------------

// ---- Components ----
import { OrderInfo } from "../../AdminPanel/OrderPanel/OrderInfo/OrderInfo.jsx";
// --------------------

// ---- Utils ----
import { isTerminalOrderStatus } from "@/utils/orderEditRules.js";
import { getOrderStatusesLabel } from "@/utils/orderStatusFilters.js";
// ---------------

const tableHeadStyle = {
  fontFamily: "fontFamily.primary",
  bgcolor: "background.paper",
  color: "primary.main",
  textAlign: "center",
  py: 0.5,
};

export const StaffOrdersTable = ({
  filteredOrders,
  allOrders,
  displayedPage,
  rowsPerPage,
  isElectronApp,
  navbarHeight,
  isCashOpen,
  canUpdateStatus,
  selectedOrdersCheckbox,
  selectableOrders,
  handleSelectAll,
  handleSelectOrders,
  handleOpenOrderModal,
  handleOpenPaymentConfirm,
  payingOrderId,
  isRefreshing,
  statusFilter,
  orderTypeFilter,
}) => (
  <TableContainer
    sx={{
      maxHeight: isElectronApp
        ? "none"
        : { xs: "calc(100vh - 360px)", md: "calc(100vh - 390px)" },
      minHeight: isElectronApp ? "auto" : 260,
      overflow: isElectronApp ? "visible" : "auto",
      border: "1px solid",
      borderColor: "background.main",
    }}
  >
    {filteredOrders.length > 0 ? (
      <Table
        stickyHeader
        aria-label="collapsible table"
        sx={{
          minWidth: 1040,
          "& .MuiTableCell-stickyHeader": {
            top: isElectronApp ? navbarHeight : 0,
          },
        }}
      >
        <TableHead sx={{ bgcolor: "background.paper" }}>
          <TableRow>
            <TableCell padding="checkbox" sx={{ bgcolor: "background.paper" }}>
              <Checkbox
                disabled={!isCashOpen || !canUpdateStatus}
                indeterminate={
                  selectedOrdersCheckbox.length > 0 &&
                  selectedOrdersCheckbox.length < selectableOrders.length
                }
                checked={
                  selectableOrders.length > 0 &&
                  selectedOrdersCheckbox.length === selectableOrders.length
                }
                onChange={handleSelectAll}
                sx={{
                  color: "primary.main",
                  "&.Mui-checked": {
                    color: "primary.main",
                  },
                }}
              />
            </TableCell>
            <TableCell sx={tableHeadStyle}>N° PEDIDO</TableCell>
            <TableCell sx={tableHeadStyle}>CLIENTE</TableCell>
            <TableCell sx={tableHeadStyle}>PUNTOS</TableCell>
            <TableCell sx={tableHeadStyle}>PAGO</TableCell>
            <TableCell sx={tableHeadStyle}>TOTAL</TableCell>
            <TableCell sx={tableHeadStyle}>FECHA/HORA</TableCell>
            <TableCell sx={tableHeadStyle}>ENTREGA</TableCell>
            <TableCell sx={tableHeadStyle}>ESTADO</TableCell>
            <TableCell sx={tableHeadStyle}>MODIFICAR</TableCell>
          </TableRow>
        </TableHead>

        <TableBody sx={{ bgcolor: "background.default" }}>
          {filteredOrders
            .slice(
              displayedPage * rowsPerPage,
              displayedPage * rowsPerPage + rowsPerPage,
            )
            .map((order) => {
              const globalIndex = allOrders.findIndex((o) => o.id === order.id);
              const terminal = isTerminalOrderStatus(order.status);

              return (
                <OrderInfo
                  key={order.id}
                  order={order}
                  globalIndex={globalIndex}
                  totalInList={allOrders.length}
                  handleSelectOrders={handleSelectOrders}
                  selectedOrdersCheckbox={selectedOrdersCheckbox}
                  handleOpenModal={handleOpenOrderModal}
                  disableSelection={!isCashOpen || !canUpdateStatus || terminal}
                  disableEdit={false}
                  onMarkPaid={handleOpenPaymentConfirm}
                  paymentUpdating={payingOrderId === order.id}
                />
              );
            })}
        </TableBody>
      </Table>
    ) : (
      <Box sx={{ p: 5, textAlign: "center" }}>
        <Typography sx={{ fontFamily: "fontFamily.primary" }}>
          {isRefreshing
            ? "CARGANDO PEDIDOS..."
            : "NO HAY PEDIDOS CON LOS FILTROS SELECCIONADOS"}
        </Typography>

        {!isRefreshing && (
          <Typography
            sx={{
              fontFamily: "fontFamily.secondary",
              color: "primary.main",
            }}
          >
            Estado: {getOrderStatusesLabel(statusFilter)} · Entrega:{" "}
            {orderTypeFilter}
          </Typography>
        )}
      </Box>
    )}
  </TableContainer>
);

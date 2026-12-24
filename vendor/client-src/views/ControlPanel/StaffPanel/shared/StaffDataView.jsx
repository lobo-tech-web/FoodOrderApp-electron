import { useId, useLayoutEffect, useRef, useState } from "react";

// ---- Material UI ----
import {
  Alert,
  Box,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  LinearProgress,
  InputAdornment,
  IconButton,
  CircularProgress,
} from "@mui/material";
// Icons
import {
  Refresh as RefreshIcon,
  Search as SearchIcon,
} from "@mui/icons-material";
// ---------------------

export const StaffDataView = ({
  title,
  description,
  allowed,
  data,
  columns,
  actions,
  renderContent,
  scrollContent = false,
  children,
}) => {
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const searchId = useId();
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(25);
  const contentRef = useRef(null);
  const [contentHeight, setContentHeight] = useState(null);

  useLayoutEffect(() => {
    const content = contentRef.current;
    if (!scrollContent || !allowed || !content) return;

    let frame;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const top = content.getBoundingClientRect().top;
        setContentHeight(Math.max(120, window.innerHeight - top - 16));
      });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(content.parentElement);
    const main = content.closest("main");
    if (main) observer.observe(main);
    window.addEventListener("resize", measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      cancelAnimationFrame(frame);
    };
  }, [scrollContent, allowed]);

  if (!allowed)
    return (
      <Alert severity="warning">
        No tenés permisos para consultar esta sección.
      </Alert>
    );

  const term = search.trim().toLocaleLowerCase("es");
  const rows = data.rows.filter(
    (row) =>
      !term || JSON.stringify(row).toLocaleLowerCase("es").includes(term),
  );

  const currentPage = Math.min(
    page,
    Math.max(0, Math.ceil(rows.length / size) - 1),
  );

  return (
    <Box data-staff-section={title}>
      <Paper
        variant="outlined"
        sx={{
          p: 2,
          mb: 2,
          bgcolor: "background.main",
          position: "sticky",
          top: { xs: 56, sm: 64 },
          zIndex: 2,
        }}
      >
        <Stack
          direction={{ xs: "column", sm: "row" }}
          gap={1}
          alignItems={{ sm: "center" }}
        >
          <Tooltip title="Actualizar">
            <IconButton
              aria-label="Actualizar"
              disabled={data.loading}
              onClick={data.refresh}
              color="primary"
              sx={{ alignSelf: { xs: "flex-start", sm: "center" } }}
            >
              {data.loading ? (
                <CircularProgress size={24} color="inherit" />
              ) : (
                <RefreshIcon />
              )}
            </IconButton>
          </Tooltip>

          <Box sx={{ flex: 1 }}>
            <Typography
              component="h1"
              sx={{ fontFamily: "fontFamily.primary", fontSize: "1.3rem" }}
            >
              {title}
            </Typography>

            <Typography
              variant="body2"
              sx={{
                fontFamily: "fontFamily.secondary",
                color: "text.secondary",
              }}
            >
              {description}
            </Typography>
          </Box>

          {actions}
        </Stack>

        <Stack
          component="form"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            setSearch(searchInput);
            setPage(0);
          }}
          direction="row"
          gap={1}
          alignItems="center"
          sx={{ mt: 2 }}
        >
          <Typography
            component="label"
            htmlFor={searchId}
            variant="body2"
            color="text.primary"
            sx={{ fontFamily: "fontFamily.secondary", flexShrink: 0 }}
          >
            Buscar
          </Typography>

          <TextField
            size="small"
            id={searchId}
            placeholder="Ingresa para buscar..."
            inputProps={{ "aria-label": "Buscar en el listado" }}
            value={searchInput}
            onChange={(event) => {
              const value = event.target.value;
              setSearchInput(value);
              if (!value) {
                setSearch("");
                setPage(0);
              }
            }}
            sx={{ width: { xs: "100%", sm: 320 }, minWidth: 0 }}
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <Tooltip title="Buscar">
                    <IconButton
                      type="submit"
                      aria-label="Buscar"
                      size="small"
                      edge="end"
                      color="primary"
                    >
                      <SearchIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </InputAdornment>
              ),
            }}
          />
        </Stack>
      </Paper>

      {data.loading && <LinearProgress />}

      {data.error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {data.error}
        </Alert>
      )}

      {renderContent ? (
        <Box
          ref={contentRef}
          role={scrollContent ? "region" : undefined}
          aria-label={
            scrollContent ? "Contenido de cierres pendientes" : undefined
          }
          tabIndex={scrollContent ? 0 : undefined}
          sx={
            scrollContent
              ? {
                  maxHeight: contentHeight ?? "60dvh",
                  overflowY: "auto",
                  overflowX: "hidden",
                  scrollbarGutter: "stable",
                  overscrollBehaviorY: "contain",
                  minWidth: 0,
                  pr: 1,
                  "&:focus-visible": {
                    outline: "2px solid",
                    outlineColor: "primary.main",
                    outlineOffset: 2,
                  },
                }
              : undefined
          }
        >
          {renderContent(rows)}
        </Box>
      ) : (
        <>
          <TableContainer
            component={Paper}
            variant="outlined"
            sx={{ maxHeight: "65vh" }}
          >
            <Table size="small" stickyHeader aria-label={title}>
              <TableHead>
                <TableRow>
                  {columns.map((column) => (
                    <TableCell
                      key={column.title}
                      sx={{
                        fontFamily: "fontFamily.primary",
                        color: "primary.main",
                      }}
                    >
                      {column.title}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>

              <TableBody>
                {rows
                  .slice(currentPage * size, (currentPage + 1) * size)
                  .map((row, index) => (
                    <TableRow key={row.id || index}>
                      {columns.map((column) => (
                        <TableCell
                          key={column.title}
                          sx={{ fontFamily: "fontFamily.secondary" }}
                        >
                          {column.render(row)}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                {!rows.length && !data.loading && (
                  <TableRow>
                    <TableCell colSpan={columns.length}>
                      No hay registros para mostrar.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>

          <TablePagination
            component="div"
            count={rows.length}
            page={currentPage}
            rowsPerPage={size}
            rowsPerPageOptions={[25, 50, 100]}
            onPageChange={(_event, value) => setPage(value)}
            onRowsPerPageChange={(event) => {
              setSize(Number(event.target.value));
              setPage(0);
            }}
            labelRowsPerPage="Filas"
          />
        </>
      )}
      {children}
    </Box>
  );
};

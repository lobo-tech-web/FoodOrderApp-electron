import { Paper, Typography, TableContainer } from "@mui/material";

export const ReportTableCard = ({ title, children, maxHeight = 360 }) => (
  <Paper
    sx={{
      width: "100%",
      borderRadius: 2,
      overflow: "hidden",
      bgcolor: "background.paper",
      border: "1px solid",
      borderColor: "divider",
    }}
  >
    <Typography
      sx={{
        fontFamily: "fontFamily.primary",
        fontSize: "1.2rem",
        textAlign: "center",
        textTransform: "uppercase",
        color: "text.primary",
        px: 2,
        py: 1.5,
        borderBottom: "1px solid",
        borderColor: "divider",
        bgcolor: "background.paper",
      }}
    >
      {title}
    </Typography>

    <TableContainer
      sx={{
        maxHeight,
        overflowX: "auto",
        "&::-webkit-scrollbar": {
          height: 8,
          width: 8,
        },
        "&::-webkit-scrollbar-thumb": {
          bgcolor: "primary.main",
          borderRadius: 2,
        },
      }}
    >
      {children}
    </TableContainer>
  </Paper>
);

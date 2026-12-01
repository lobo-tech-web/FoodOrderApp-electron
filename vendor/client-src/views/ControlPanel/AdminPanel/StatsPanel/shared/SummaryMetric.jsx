import { Paper, Box, Typography } from "@mui/material";

export const SummaryMetric = ({ icon, label, value }) => (
  <Paper
    elevation={0}
    sx={{
      p: 2,
      border: "1px solid",
      borderColor: "primary.main",
      bgcolor: "background.paper",
      minHeight: 96,
    }}
  >
    <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
      {icon}

      <Typography
        variant="body2"
        sx={{
          fontFamily: "fontFamily.secondary",
          color: "primary.main",
        }}
      >
        {label}
      </Typography>
    </Box>

    <Typography
      variant="h5"
      sx={{
        fontFamily: "fontFamily.primary",
        color: "text.primary",
      }}
    >
      {value}
    </Typography>
  </Paper>
);

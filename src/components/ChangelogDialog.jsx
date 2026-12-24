// ---- Material UI ----
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
} from "@mui/material";
// ---------------------

export const ChangelogDialog = ({ data, open, onClose }) => (
  <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth scroll="paper">
    <DialogTitle sx={{ fontFamily: "fontFamily.primary", textAlign: "center" }}>
      Novedades de la versión {data?.version}
    </DialogTitle>

    <DialogContent dividers>
      <Typography
        sx={{ mb: 2, fontFamily: "fontFamily.secondary", fontWeight: 600 }}
      >
        {data?.entry?.title}
      </Typography>

      {data?.entry?.sections?.map((section) => (
        <Box key={section.title} sx={{ mb: 2 }}>
          <Typography
            color="primary.main"
            sx={{
              fontFamily: "fontFamily.primary",
              fontWeight: "bold",
              textTransform: "uppercase",
              borderBottom: "1px solid",
              textAlign: "start",
            }}
          >
            {section.title}
          </Typography>

          <Box component="ul" sx={{ pl: 2.5, m: 0 }}>
            {section.items.map((item) => (
              <Typography
                component="li"
                key={item}
                sx={{
                  mt: 1,
                  fontFamily: "fontFamily.secondary",
                  color: "#000",
                }}
              >
                {item}
              </Typography>
            ))}
          </Box>
        </Box>
      ))}
    </DialogContent>

    <DialogActions>
      <Button fullWidth variant="contained" onClick={onClose}>
        Entendido
      </Button>
    </DialogActions>
  </Dialog>
);

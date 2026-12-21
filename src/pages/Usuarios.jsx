import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Radio,
  RadioGroup,
  Select,
  Checkbox,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import {
  createSheetRow,
  deleteSheetRow,
  getMdeConfig,
  saveMdeConfig,
  sendEmail,
  updateSheetRow,
} from "../api/api";
import EmailComposerDialog from "../components/EmailComposerDialog";

const toText = (value) => String(value ?? "").trim() || "No disponible";
const isChecked = (value) => {
  const normalized = normalize(value);
  return value === true || normalized === "true" || normalized === "1" || normalized === "si" || normalized === "sí";
};
const normalize = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

const sortById = (items) =>
  [...items].sort((a, b) => Number(a?.id ?? 0) - Number(b?.id ?? 0));

const getTipoDependencia = (dependencia) => {
  const value = normalize(dependencia?.tipo);
  if (value === "escuela") return "Escuela";
  if (value === "oficina") return "Oficina";
  return "No definido";
};

const getSheet = (data, ...keys) => {
  for (const key of keys) {
    const value = data?.[key];
    if (Array.isArray(value)) return value;
  }
  return [];
};

const isPrivilegedRole = (role) => {
  const value = normalize(role);
  return (
    value === "administrador" || value === "sistemas" || value === "calidad"
  );
};

function Usuarios({ data, userInfo, onRefreshData }) {
  const [users, setUsers] = useState([]);
  const [dependencies, setDependencies] = useState([]);
  const [open, setOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [editLoading, setEditLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [filterTipoDependencia, setFilterTipoDependencia] = useState("TODAS");
  const [emailMode, setEmailMode] = useState(false);
  const [emailComposerOpen, setEmailComposerOpen] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [form, setForm] = useState({
    correo: "",
    id_dependencia: "",
    mdeUrl: "",
    editor: false,
  });
  const [editForm, setEditForm] = useState({
    id: "",
    correo: "",
    id_dependencia: "",
    mdeUrl: "",
    editor: false,
  });
  const [selectedUser, setSelectedUser] = useState(null);
  const [atTooltipOpen, setAtTooltipOpen] = useState(false);
  const atTooltipTimerRef = useRef(null);
  const [warning, setWarning] = useState("");

  useEffect(() => {
    setUsers(sortById(getSheet(data, "USUARIOS")));
    setDependencies(sortById(getSheet(data, "DEPENDENCIA", "DEPENDENCIAS")));
  }, [data]);

  useEffect(() => {
    return () => {
      if (atTooltipTimerRef.current) {
        clearTimeout(atTooltipTimerRef.current);
      }
    };
  }, []);

  const role = normalize(userInfo?.rol || userInfo?.permiso);
  const canManageUsers = isPrivilegedRole(role);

  const dependencyById = useMemo(
    () => new Map(dependencies.map((item) => [String(item.id), item])),
    [dependencies],
  );

  const filteredUsers = useMemo(() => {
    if (filterTipoDependencia === "TODAS") return users;
    return users.filter((user) => {
      const dep = dependencyById.get(String(user.id_dependencia));
      return getTipoDependencia(dep) === filterTipoDependencia;
    });
  }, [users, filterTipoDependencia, dependencyById]);

  const selectedUsers = useMemo(
    () => users.filter((user) => selectedUserIds.includes(String(user.id))),
    [users, selectedUserIds],
  );

  const resetForm = () => {
    setForm({
      correo: "",
      id_dependencia: "",
      mdeUrl: "",
      editor: false,
    });
  };

  const handleOpen = () => {
    setError("");
    setSuccess("");
    setWarning("");
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
    setError("");
    setSuccess("");
    setWarning("");
  };

  const stopEmailMode = () => {
    setEmailMode(false);
    setSelectedUserIds([]);
    setEmailComposerOpen(false);
  };

  const closeEditDialog = () => {
    setEditOpen(false);
    setSelectedUser(null);
    setEditForm({
      id: "",
      correo: "",
      id_dependencia: "",
      mdeUrl: "",
      editor: false,
    });
    setError("");
  };

  const closeDeleteDialog = () => {
    setDeleteOpen(false);
    setSelectedUser(null);
    setError("");
  };

  const showAtTooltip = () => {
    setAtTooltipOpen(true);
    if (atTooltipTimerRef.current) {
      clearTimeout(atTooltipTimerRef.current);
    }
    atTooltipTimerRef.current = setTimeout(() => {
      setAtTooltipOpen(false);
    }, 2500);
  };

  const handleChange = (field) => (event) => {
    let value = event.target.value;
    if (field === "correo") {
      if (/@/.test(value)) {
        showAtTooltip();
      }
      value = value.replace(/@/g, "");
    }
    setForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleCorreoKeyDown = (event) => {
    if (event.key === "@") {
      event.preventDefault();
      showAtTooltip();
    }
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError("");
    setSuccess("");
    setWarning("");
    try {
      const localPart = String(form.correo || "").trim();
      const fullEmail = `${localPart}@correounivalle.edu.co`;
      if (!localPart || !form.id_dependencia || !String(form.mdeUrl).trim()) {
        throw new Error("Completa correo, dependencia y enlace del MDE.");
      }

      const response = await createSheetRow("USUARIOS", {
        id_dependencia: String(form.id_dependencia),
        correo: fullEmail,
        editor: Boolean(form.editor),
        rol: "usuario",
      });

      const createdId = String(
        response?.id ?? response?.data?.id ?? response?.insertId ?? "",
      );

      const mdeResponse = await saveMdeConfig(form.id_dependencia, form.mdeUrl);

      setUsers((prev) =>
        sortById([
          ...prev,
          {
            id: createdId || String(Date.now()),
            id_dependencia: String(form.id_dependencia),
            correo: fullEmail,
            editor: Boolean(form.editor),
            rol: "usuario",
          },
        ]),
      );
      if (mdeResponse?.sharing) {
        applyMdeSaveResult(
          form.id_dependencia,
          form.mdeUrl,
          mdeResponse,
          "Usuario y MDE guardados.",
        );
      } else {
        setSuccess("Usuario creado correctamente.");
      }
      resetForm();
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err.message ||
          "No se pudo crear el usuario.",
      );
    } finally {
      setLoading(false);
    }
  };

  const openEditDialog = async (user) => {
    setError("");
    setSuccess("");
    setWarning("");
    setSelectedUser(user);
    setEditForm({
      id: String(user?.id ?? ""),
      correo: String(user?.correo ?? "").replace(
        /@correounivalle\.edu\.co$/i,
        "",
      ),
      id_dependencia: String(user?.id_dependencia ?? ""),
      mdeUrl: "",
      editor:
        user?.editor === true || String(user?.editor).toLowerCase() === "true",
    });
    try {
      const response = await getMdeConfig(user?.id_dependencia);
      setEditForm((prev) => ({ ...prev, mdeUrl: response?.data?.url || "" }));
    } catch (err) {
      setError("No se pudo cargar el enlace actual del MDE.");
    }
    setEditOpen(true);
  };

  const handleEditChange = (field) => (event) => {
    let value = event.target.value;
    if (field === "correo") {
      if (/@/.test(value)) {
        showAtTooltip();
      }
      value = value.replace(/@/g, "");
    }
    setEditForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleEditSave = async () => {
    setEditLoading(true);
    setError("");
    setSuccess("");
    setWarning("");
    try {
      const localPart = String(editForm.correo || "").trim();
      const fullEmail = `${localPart}@correounivalle.edu.co`;
      if (!localPart || !editForm.id_dependencia || !String(editForm.mdeUrl).trim()) {
        throw new Error("Completa correo, dependencia y enlace del MDE.");
      }

      await updateSheetRow("USUARIOS", editForm.id, {
        correo: fullEmail,
        id_dependencia: String(editForm.id_dependencia),
        editor: Boolean(editForm.editor),
      });

      const mdeResponse = await saveMdeConfig(editForm.id_dependencia, editForm.mdeUrl);

      setUsers((prev) =>
        sortById(
          prev.map((user) =>
            String(user.id) === String(editForm.id)
              ? {
                  ...user,
                  correo: fullEmail,
                  id_dependencia: String(editForm.id_dependencia),
                  editor: Boolean(editForm.editor),
                }
              : user,
          ),
        ),
      );
      if (mdeResponse?.sharing) {
        applyMdeSaveResult(
          editForm.id_dependencia,
          editForm.mdeUrl,
          mdeResponse,
          "Usuario y MDE actualizados.",
        );
      } else {
        setSuccess("Usuario actualizado correctamente.");
      }
      closeEditDialog();
      if (typeof onRefreshData === "function") {
        await onRefreshData();
      }
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err.message ||
          "No se pudo actualizar el usuario.",
      );
    } finally {
      setEditLoading(false);
    }
  };

  const openDeleteDialog = (user) => {
    setError("");
    setSuccess("");
    setSelectedUser(user);
    setDeleteOpen(true);
  };

  const toggleSelectedUser = (userId) => {
    setSelectedUserIds((prev) =>
      prev.includes(String(userId))
        ? prev.filter((id) => String(id) !== String(userId))
        : [...prev, String(userId)],
    );
  };

  const handleEmailModeToggle = () => {
    setError("");
    setSuccess("");
    setEmailMode((prev) => {
      const next = !prev;
      if (!next) {
        setSelectedUserIds([]);
        setEmailComposerOpen(false);
      }
      return next;
    });
  };

  const handleSelectAllVisible = () => {
    setSelectedUserIds((prev) => {
      const visibleIds = filteredUsers.map((user) => String(user.id));
      const merged = new Set(prev);
      visibleIds.forEach((id) => merged.add(id));
      return Array.from(merged);
    });
  };

  const handleClearSelection = () => {
    setSelectedUserIds([]);
  };

  const handleOpenEmailComposer = () => {
    if (!selectedUsers.length) {
      setError("Selecciona al menos un usuario para enviar el correo.");
      return;
    }
    setError("");
    setEmailComposerOpen(true);
  };

  const handleSendEmail = async (payload) => {
    setEmailLoading(true);
    setError("");
    setSuccess("");
    try {
      await sendEmail(payload);
      setSuccess("Correo enviado correctamente.");
      stopEmailMode();
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err.message ||
          "No se pudo enviar el correo.",
      );
    } finally {
      setEmailLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedUser?.id) return;
    setDeleteLoading(true);
    setError("");
    setSuccess("");
    try {
      await deleteSheetRow("USUARIOS", selectedUser.id);
      setUsers((prev) =>
        prev.filter((user) => String(user.id) !== String(selectedUser.id)),
      );
      setSuccess("Usuario eliminado correctamente.");
      closeDeleteDialog();
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err.message ||
          "No se pudo eliminar el usuario.",
      );
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleManualShareChange = async (dependency, field) => {
    const dependencyId = String(dependency?.id ?? "");
    if (!dependencyId) return;
    const previousValue = dependency?.[field];
    const nextValue = !isChecked(previousValue);

    setDependencies((prev) =>
      prev.map((item) =>
        String(item.id) === dependencyId
          ? { ...item, [field]: nextValue }
          : item,
      ),
    );

    try {
      await updateSheetRow("DEPENDENCIAS", dependencyId, {
        [field]: nextValue,
      });
    } catch (err) {
      setDependencies((prev) =>
        prev.map((item) =>
          String(item.id) === dependencyId
            ? { ...item, [field]: previousValue }
            : item,
        ),
      );
      setError(
        err?.response?.data?.message ||
          err.message ||
          "No se pudo actualizar el estado de compartición.",
      );
    }
  };

  const applyMdeSaveResult = (dependencyId, url, response, actionMessage) => {
    const serviceAccountShared = response?.sharing?.serviceAccount?.shared;
    const fsaludShared = response?.sharing?.fsalud?.shared;
    setDependencies((prev) =>
      prev.map((dependency) =>
        String(dependency.id) === String(dependencyId)
          ? {
              ...dependency,
              mde_url: response?.data?.url || url,
              mde_compartido_cuenta_servicio:
                serviceAccountShared === true || serviceAccountShared === false
                  ? serviceAccountShared
                  : "",
            }
          : dependency,
      ),
    );

    const serviceStatus =
      serviceAccountShared === true
        ? "verificado"
        : serviceAccountShared === false
          ? "sin acceso"
          : "pendiente de verificación";
    const fsaludStatus = fsaludShared === true ? "OK" : "pendiente";
    const summary = `${actionMessage} Cuenta de servicio: ${serviceStatus}; sistemas: ${fsaludStatus}.`;

    if (serviceAccountShared === true) {
      setSuccess(summary);
    } else {
      setWarning(
        `${summary} ${response?.verification?.message || "El enlace se guardó, pero no se pudo confirmar el acceso."}`,
      );
    }
  };

  if (!canManageUsers) {
    return (
      <Paper sx={{ p: 3 }}>
        <Typography variant="h6" sx={{ fontWeight: 700 }}>
          Gestión de Usuarios
        </Typography>
        <Typography variant="body2" sx={{ mt: 1 }}>
          No tienes permisos para ver esta sección.
        </Typography>
      </Paper>
    );
  }

  return (
    <Box sx={{ py: 2 }}>
      <Paper sx={{ p: 3, mb: 2 }}>
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            gap: 2,
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 800 }}>
              Gestión de Usuarios
            </Typography>

            <Typography variant="body2" color="text.secondary">
              Administra los usuarios del sistema.
            </Typography>
            <FormControl>
              <Typography
                variant="body2"
                sx={{ fontWeight: 600, mb: 0.5, mt: 2 }}
              >
                Tipo de dependencia
              </Typography>
              <RadioGroup
                row
                value={filterTipoDependencia}
                onChange={(e) => setFilterTipoDependencia(e.target.value)}
              >
                <FormControlLabel
                  value="TODAS"
                  control={<Radio size="small" />}
                  label="Todas"
                />
                <FormControlLabel
                  value="Oficina"
                  control={<Radio size="small" />}
                  label="Oficina"
                />
                <FormControlLabel
                  value="Escuela"
                  control={<Radio size="small" />}
                  label="Escuela"
                />
              </RadioGroup>
            </FormControl>
          </Box>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            <Button variant="outlined" onClick={handleEmailModeToggle}>
              {emailMode ? "Cancelar correo" : "Enviar correo"}
            </Button>
            {emailMode && (
              <>
                <Button variant="outlined" onClick={handleSelectAllVisible}>
                  Seleccionar todos
                </Button>
                <Button variant="outlined" onClick={handleClearSelection}>
                  Limpiar selección
                </Button>
                <Button
                  variant="contained"
                  onClick={handleOpenEmailComposer}
                  disabled={!selectedUsers.length}
                >
                  Continuar con {selectedUsers.length} seleccionado
                </Button>
              </>
            )}
            <Button variant="contained" onClick={handleOpen}>
              Crear usuario
            </Button>
          </Box>
        </Box>
      </Paper>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {warning && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {warning}
        </Alert>
      )}
      {success && (
        <Alert severity="success" sx={{ mb: 2 }}>
          {success}
        </Alert>
      )}

      <TableContainer component={Paper}>
        <Table size="small" sx={{ tableLayout: "fixed", width: "100%" }}>
          <TableHead>
            <TableRow>
              {emailMode && <TableCell padding="checkbox" />}
              <TableCell sx={{ fontWeight: 700, width: 58 }}>ID</TableCell>
              <TableCell sx={{ fontWeight: 700, width: 180 }}>Correo</TableCell>
              <TableCell sx={{ fontWeight: 700, width: 145 }}>Dependencia</TableCell>
              <TableCell sx={{ fontWeight: 700, width: 135 }} align="center">
                Compartido con sistemas
              </TableCell>
              <TableCell sx={{ fontWeight: 700, width: 150 }} align="center">
                Compartido cuenta de servicio
              </TableCell>
              <TableCell sx={{ fontWeight: 700, width: 120 }}>
                Enlace del MDE
              </TableCell>
              <TableCell sx={{ fontWeight: 700, width: 70 }}>Rol</TableCell>
              <TableCell sx={{ fontWeight: 700, width: 100 }} align="right">
                Acciones
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredUsers.map((user) => (
              <TableRow key={user.id}>
                {emailMode && (
                  <TableCell padding="checkbox">
                    <Checkbox
                      size="small"
                      checked={selectedUserIds.includes(String(user.id))}
                      onChange={() => toggleSelectedUser(user.id)}
                    />
                  </TableCell>
                )}
                <TableCell sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {toText(user.id)}
                </TableCell>
                <TableCell sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {toText(user.correo)}
                </TableCell>
                <TableCell sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {toText(
                    dependencyById.get(String(user.id_dependencia))?.nombre,
                  )}
                </TableCell>
                <TableCell align="center">
                  <Checkbox
                    size="small"
                    onChange={() =>
                      handleManualShareChange(
                        dependencyById.get(String(user.id_dependencia)),
                        "mde_compartido_fsalud",
                      )
                    }
                    checked={isChecked(
                      dependencyById.get(String(user.id_dependencia))
                        ?.mde_compartido_fsalud,
                    )}
                    inputProps={{
                      "aria-label": "Compartido con sistemas",
                    }}
                  />
                </TableCell>
                <TableCell align="center">
                  <Tooltip title="Se verifica automáticamente al guardar el enlace del MDE.">
                    <span>
                      <Checkbox
                        size="small"
                        disabled
                        checked={isChecked(
                          dependencyById.get(String(user.id_dependencia))
                            ?.mde_compartido_cuenta_servicio,
                        )}
                        inputProps={{
                          "aria-label": "Compartido con cuenta de servicio",
                        }}
                      />
                    </span>
                  </Tooltip>
                </TableCell>
                <TableCell sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {(() => {
                    const mdeUrl = String(
                      dependencyById.get(String(user.id_dependencia))?.mde_url || "",
                    ).trim();
                    return mdeUrl ? (
                      <a
                        href={mdeUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          display: "inline-block",
                          maxWidth: 100,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                        title={mdeUrl}
                      >
                        Abrir MDE
                      </a>
                    ) : (
                      toText(mdeUrl)
                    );
                  })()}
                </TableCell>
                <TableCell sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {toText(user.rol)}
                </TableCell>
                <TableCell align="right">
                  <Tooltip title="Editar usuario">
                    <IconButton
                      size="small"
                      onClick={() => openEditDialog(user)}
                      sx={{ mr: 0.5 }}
                    >
                      <EditIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Eliminar usuario">
                    <IconButton
                      size="small"
                      color="error"
                      onClick={() => openDeleteDialog(user)}
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm">
        <DialogTitle>Crear usuario</DialogTitle>
        <DialogContent dividers>
          <Box sx={{ display: "grid", gap: 2 }}>
            <Tooltip
              open={atTooltipOpen}
              title="El @ ya está puesto"
              placement="top"
              arrow
            >
              <TextField
                fullWidth
                label="Correo"
                helperText="@correounivalle.edu.co se agrega automáticamente"
                value={form.correo}
                onChange={handleChange("correo")}
                onKeyDown={handleCorreoKeyDown}
                InputProps={{
                  sx: {
                    position: "relative",
                    "& input": {
                      width: "48%",
                      minWidth: "48%",
                      textAlign: "right",
                      fontSize: "1.3rem",
                    },
                  },
                  endAdornment: (
                    <Box
                      component="span"
                      sx={{
                        position: "absolute",
                        left: "50%",
                        top: "50%",
                        transform: "translateY(-50%)",
                        color: "text.secondary",
                        fontSize: "1.3rem",
                        pointerEvents: "none",
                        whiteSpace: "nowrap",
                      }}
                    >
                      @correounivalle.edu.co
                    </Box>
                  ),
                }}
              />
            </Tooltip>
            <FormControl fullWidth>
              <InputLabel>Dependencia</InputLabel>
              <Select
                value={form.id_dependencia}
                label="Dependencia"
                onChange={handleChange("id_dependencia")}
              >
                <MenuItem value="">Seleccione una dependencia</MenuItem>
                {dependencies.map((item) => (
                  <MenuItem key={item.id} value={String(item.id)}>
                    {toText(item.nombre)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              fullWidth
              label="Enlace del MDE"
              placeholder="https://docs.google.com/spreadsheets/d/..."
              value={form.mdeUrl}
              onChange={handleChange("mdeUrl")}
              helperText="Se guardará asociado a la dependencia y se verificarán sus permisos."
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={Boolean(form.editor)}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      editor: event.target.checked,
                    }))
                  }
                />
              }
              label="Creacion"
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose}>Cerrar</Button>
          <Button variant="contained" onClick={handleSubmit} disabled={loading}>
            Guardar
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={editOpen} onClose={closeEditDialog} fullWidth maxWidth="sm">
        <DialogTitle>Editar usuario</DialogTitle>
        <DialogContent dividers>
          <Box sx={{ display: "grid", gap: 2 }}>
            <TextField fullWidth label="ID" value={editForm.id} disabled />
            <Tooltip
              open={atTooltipOpen}
              title="El @ ya está puesto"
              placement="top"
              arrow
            >
              <TextField
                fullWidth
                label="Correo"
                helperText="@correounivalle.edu.co se agrega automáticamente"
                value={editForm.correo}
                onChange={handleEditChange("correo")}
                onKeyDown={handleCorreoKeyDown}
                InputProps={{
                  sx: {
                    position: "relative",
                    "& input": {
                      width: "48%",
                      minWidth: "48%",
                      textAlign: "right",
                      fontSize: "1.3rem",
                    },
                  },
                  endAdornment: (
                    <Box
                      component="span"
                      sx={{
                        position: "absolute",
                        left: "50%",
                        top: "50%",
                        transform: "translateY(-50%)",
                        color: "text.secondary",
                        fontSize: "1.3rem",
                        pointerEvents: "none",
                        whiteSpace: "nowrap",
                      }}
                    >
                      @correounivalle.edu.co
                    </Box>
                  ),
                }}
              />
            </Tooltip>
            <FormControl fullWidth>
              <InputLabel>Dependencia</InputLabel>
              <Select
                value={editForm.id_dependencia}
                label="Dependencia"
                onChange={handleEditChange("id_dependencia")}
              >
                <MenuItem value="">Seleccione una dependencia</MenuItem>
                {dependencies.map((item) => (
                  <MenuItem key={item.id} value={String(item.id)}>
                    {toText(item.nombre)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              fullWidth
              label="Enlace del MDE"
              placeholder="https://docs.google.com/spreadsheets/d/..."
              value={editForm.mdeUrl}
              onChange={handleEditChange("mdeUrl")}
              helperText="Se guardará asociado a la dependencia y se verificarán sus permisos."
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={Boolean(editForm.editor)}
                  onChange={(event) =>
                    setEditForm((prev) => ({
                      ...prev,
                      editor: event.target.checked,
                    }))
                  }
                />
              }
              label="Creacion"
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeEditDialog}>Cancelar</Button>
          <Button
            variant="contained"
            onClick={handleEditSave}
            disabled={editLoading}
          >
            Guardar cambios
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={deleteOpen}
        onClose={closeDeleteDialog}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Eliminar usuario</DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2">
            ¿Seguro que deseas eliminar a{" "}
            <strong>{toText(selectedUser?.correo)}</strong>?
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDeleteDialog}>Cancelar</Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleDelete}
            disabled={deleteLoading}
          >
            Eliminar
          </Button>
        </DialogActions>
      </Dialog>

      <EmailComposerDialog
        open={emailComposerOpen}
        users={selectedUsers}
        loading={emailLoading}
        onClose={() => setEmailComposerOpen(false)}
        onSend={handleSendEmail}
      />
    </Box>
  );
}

export default Usuarios;

import axios from "axios";

const API_URL =
  import.meta.env.VITE_API_BASE ||
  import.meta.env.VITE_API_BASE_LOCAL ||
  "https://planeacion-server.vercel.app";

const api = axios.create({
  baseURL: API_URL,
});

export const getData = async () => {
  const response = await api.get("/getAllSheetsData");
  return response.data;
};

export const createSheetRow = async (sheetName, data) => {
  try {
    const response = await api.post(`/${sheetName}`, { data });
    console.log("Create sheet row response:", response);
    console.log("Response data:", response.data);
    return response.data;
  } catch (error) {
    console.error("Error creating sheet row:", error);
    throw error;
  }
};

export const saveEvidenceRow = async (indicatorId, fieldName, urlValue) => {
  try {
    const response = await api.post(`/evidencias/${indicatorId}`, {
      data: {
        [fieldName]: urlValue,
      },
    });
    console.log("Save evidence row response:", response.data);
    return response.data;
  } catch (error) {
    console.error("Error saving evidence row:", error);
    throw error;
  }
};

export const updateSheetRow = async (sheetName, id, data) => {
  try {
    const response = await api.put(`/${sheetName}/${id}`, { data });
    return response.data;
  } catch (error) {
    console.error("Error updating sheet row:", error);
    throw error;
  }
};

export const deleteSheetRow = async (sheetName, id) => {
  try {
    const response = await api.delete(`/${sheetName}/${id}`);
    return response.data;
  } catch (error) {
    console.error("Error deleting sheet row:", error);
    throw error;
  }
};

export const sendEmail = async (payload) => {
  try {
    const response = await api.post("/send-email", payload);
    return response.data;
  } catch (error) {
    console.error("Error sending email:", error);
    throw error;
  }
};

export const uploadDrive = async (file, fileId) => {
  try {
    const formData = new FormData();
    formData.append("file", file);
    if (fileId) formData.append("fileId", fileId);
    const response = await api.post("/upload-drive", formData);
    return response.data;
  } catch (error) {
    console.error("Error uploading file to Drive:", error);
    throw error;
  }
};

export const deleteDrive = async (fileId) => {
  try {
    const response = await api.delete(`/upload-drive/${fileId}`);
    return response.data;
  } catch (error) {
    console.error("Error deleting file from Drive:", error);
    throw error;
  }
};

export const syncSheets = async () => {
  try {
    const response = await api.post("/sync-sheets");
    return response.data;
  } catch (error) {
    console.error("Error sincronizando hojas de cálculo:", error);
    throw error;
  }
};

export const getMdeConfig = async (dependencyId) => {
  const response = await api.get(`/mde-config/${dependencyId}`);
  return response.data;
};

export const saveMdeConfig = async (dependencyId, url) => {
  const response = await api.put(`/mde-config/${dependencyId}`, { url });
  return response.data;
};

export default api;

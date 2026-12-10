import Server from "../models/Server.js";

const editableFields = new Set([
  "serverName", "hostname", "ipAddress", "operatingSystem", "environment",
  "status", "cpuThreshold", "memoryThreshold", "diskThreshold", "isActive",
]);

export function validateServerBody(req, res, next) {
  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({ success: false, message: "Send a JSON object with server fields." });
  }
  const fields = Object.keys(body);
  if (!fields.length || fields.some(field => !editableFields.has(field))) {
    return res.status(400).json({ success: false, message: "Supply one or more editable server fields only." });
  }
  next();
}

function sendServer(res, server, message, status = 200) {
  if (!server) {
    return res.status(404).json({ success: false, message: "Server not found." });
  }
  return res.status(status).json({ success: true, message, data: server });
}

export async function createServer(req, res) {
  const server = await Server.create(req.body);
  return sendServer(res, server, "Server created.", 201);
}

export async function listServers(req, res) {
  const servers = await Server.find({});
  return res.json({ success: true, message: "Servers retrieved.", data: servers });
}

export async function getServer(req, res) {
  const server = await Server.findById(req.params.id);
  return sendServer(res, server, "Server retrieved.");
}

export async function updateServer(req, res) {
  const server = await Server.findByIdAndUpdate(req.params.id, { $set: req.body }, {
    runValidators: true,
    returnDocument: "after",
  });
  return sendServer(res, server, "Server updated.");
}

export async function deleteServer(req, res) {
  const server = await Server.findByIdAndDelete(req.params.id);
  return sendServer(res, server, "Server deleted.");
}

export function handleServerError(error, req, res, next) {
  if (res.headersSent) return next(error);

  if (error.code === 11000 && (error.keyPattern?.hostname || Object.hasOwn(error.keyValue ?? {}, "hostname"))) {
    return res.status(409).json({ success: false, message: "Hostname is already in use." });
  }
  if (error.name === "ValidationError" || error.name === "CastError") {
    const paths = error.errors ? Object.keys(error.errors) : [error.path];
    const fields = paths.filter(path => editableFields.has(path));
    const message = fields.length ? "Check these server fields: " + fields.join(", ") + "." : "Invalid server fields.";
    return res.status(400).json({ success: false, message });
  }
  if (error.type && error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({ success: false, message: "Unable to read the request body." });
  }
  return res.status(500).json({ success: false, message: "Unable to complete the server request." });
}

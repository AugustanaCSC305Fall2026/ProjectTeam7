import api from "./backendApi";

const pendingWrites = new Map();

export function loadDashboardResource(resource) {
  const load = () => api.get(`/admin/${resource}`);
  const pending = pendingWrites.get(resource);
  return pending ? pending.then(load, load) : load();
}

export function startDashboardWrite(resource, write) {
  if (pendingWrites.has(resource)) return null;

  const pending = write();
  pendingWrites.set(resource, pending);

  const clear = () => pendingWrites.delete(resource);
  pending.then(clear, clear);
  return pending;
}

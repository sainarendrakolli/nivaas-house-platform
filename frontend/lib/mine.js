"use client";

import { useCallback, useEffect, useState } from "react";
import { listingsApi } from "./api";

/** The signed-in partner's own lands / products / listings / portfolio, with save + photo helpers. */
export function useMine(kind) {
  const [state, setState] = useState({ items: [], loading: true, error: "" });

  const reload = useCallback(
    () =>
      listingsApi
        .mine(kind)
        .then((r) => setState({ items: r.results, loading: false, error: "" }))
        .catch((e) => setState({ items: [], loading: false, error: e.message })),
    [kind]
  );

  useEffect(() => {
    reload();
  }, [reload]);

  /** Create or update, then upload new general photos and room (walkthrough) photos. Returns the saved item. */
  const save = useCallback(
    async (body, files = [], id = null, roomRows = []) => {
      const item = id ? await listingsApi.update(kind, id, body) : await listingsApi.create(kind, body);
      if (files.length) await listingsApi.uploadPhotos(kind, item.id, files);
      const roomFiles = roomRows.flatMap((r) => (r.room.trim() ? r.files.map((f) => [f, r.room.trim()]) : []));
      if (roomFiles.length) await listingsApi.uploadPhotos(kind, item.id, roomFiles.map((x) => x[0]), roomFiles.map((x) => x[1]));
      await reload();
      return item;
    },
    [kind, reload]
  );

  const remove = useCallback(
    async (id) => {
      await listingsApi.remove(kind, id);
      await reload();
    },
    [kind, reload]
  );

  const removePhoto = useCallback(
    async (photoId) => {
      await listingsApi.deletePhoto(photoId);
      await reload();
    },
    [reload]
  );

  return { ...state, reload, save, remove, removePhoto };
}

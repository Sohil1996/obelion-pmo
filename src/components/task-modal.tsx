"use client";

import { useEffect, useState } from "react";
import { Button, Field, Input, Modal, Select } from "./ui";
import { useStore } from "@/lib/store";
import { todayISO } from "@/lib/dates";
import { TASK_STATUSES, type Task } from "@/lib/types";

export function TaskModal({
  open,
  onClose,
  task,
  defaults,
}: {
  open: boolean;
  onClose: () => void;
  task?: Task | null;
  defaults?: Partial<Task>;
}) {
  const { state, actions } = useStore();
  const blank = (): Omit<Task, "id"> => ({
    title: "",
    projectId: state.projects[0]?.id ?? null,
    assigneeId: state.currentUserId,
    status: "Pending",
    due: todayISO(),
    ...defaults,
  });
  const [form, setForm] = useState<Omit<Task, "id">>(blank);

  useEffect(() => {
    if (open) setForm(task ? { ...task } : blank());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, task]);

  const save = () => {
    if (!form.title.trim()) return;
    if (task) actions.updateTask(task.id, { ...form, title: form.title.trim() });
    else actions.addTask({ ...form, title: form.title.trim() });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={task ? "Edit task" : "New task"}
      footer={
        <>
          {task && (
            <Button
              variant="danger"
              className="mr-auto"
              onClick={() => {
                actions.deleteTask(task.id);
                onClose();
              }}
            >
              Delete
            </Button>
          )}
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save} disabled={!form.title.trim()}>
            {task ? "Save" : "Create task"}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Field label="Title">
          {(id) => <Input id={id} autoFocus value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="What needs doing?" />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Project">
            {(id) => (
              <Select id={id} value={form.projectId ?? ""} onChange={(e) => setForm({ ...form, projectId: e.target.value || null })}>
                <option value="">No project</option>
                {state.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Assignee">
            {(id) => (
              <Select id={id} value={form.assigneeId} onChange={(e) => setForm({ ...form, assigneeId: e.target.value })}>
                {state.users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Status">
            {(id) => (
              <Select id={id} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Task["status"] })}>
                {TASK_STATUSES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Due date">
            {(id) => <Input id={id} type="date" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} />}
          </Field>
        </div>
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}

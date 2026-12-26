// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "vue";
import { call, toast } from "frappe-ui";
import { useGeneration } from "./useGeneration";

vi.mock("frappe-ui", () => ({
	call: vi.fn(),
	toast: vi.fn(),
}));

function mountGeneration() {
	let generation;
	const app = createApp({
		setup() {
			generation = useGeneration();
			return () => null;
		},
	});
	app.mount(document.createElement("div"));
	return { generation, unmount: () => app.unmount() };
}

describe("useGeneration", () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.resetAllMocks();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("starts a job, serialises skip list, and stops polling when finished", async () => {
		call.mockResolvedValueOnce({ job_id: "job-1" }).mockResolvedValueOnce({
			status: "finished",
			result: { total_created: 3, target: "Customer" },
		});

		const { generation, unmount } = mountGeneration();
		await generation.startGeneration({
			doctype: "Customer",
			count: 3,
			resolveDeps: true,
			fastInsert: true,
			customInstructions: "",
			skipDoctypes: ["Company"],
		});

		expect(call).toHaveBeenNthCalledWith(1, "frappe_faker.api.generate.enqueue_generation", {
			doctype: "Customer",
			count: 3,
			resolve_deps: true,
			fast_insert: true,
			custom_instructions: null,
			skip: '["Company"]',
		});
		expect(generation.phase.value).toBe("generating");
		expect(generation.jobId.value).toBe("job-1");

		await vi.advanceTimersByTimeAsync(2000);
		expect(call).toHaveBeenNthCalledWith(2, "frappe_faker.api.generate.get_job_status", {
			job_id: "job-1",
		});
		expect(generation.phase.value).toBe("done");
		expect(generation.result.value.total_created).toBe(3);
		expect(toast).toHaveBeenCalledWith(
			expect.objectContaining({ title: "Generation complete" })
		);

		await vi.advanceTimersByTimeAsync(6000);
		expect(call).toHaveBeenCalledTimes(2);
		unmount();
	});

	it("maps PermissionError to the System Manager message", async () => {
		call.mockRejectedValueOnce({ exc_type: "PermissionError" });
		const { generation, unmount } = mountGeneration();

		await generation.startGeneration({
			doctype: "Customer",
			count: 1,
			resolveDeps: false,
			fastInsert: true,
			skipDoctypes: [],
		});

		expect(call.mock.calls[0][1].skip).toBeNull();
		expect(generation.phase.value).toBe("error");
		expect(generation.error.value).toBe("You need System Manager role to use Frappe Faker.");
		unmount();
	});

	it("enters error after three consecutive polling failures", async () => {
		call.mockResolvedValueOnce({ job_id: "job-2" }).mockRejectedValue(
			new Error("network down")
		);
		const { generation, unmount } = mountGeneration();

		await generation.startGeneration({
			doctype: "Note",
			count: 1,
			resolveDeps: true,
			fastInsert: true,
		});

		await vi.advanceTimersByTimeAsync(4000);
		expect(generation.phase.value).toBe("generating");
		await vi.advanceTimersByTimeAsync(2000);
		expect(generation.phase.value).toBe("error");
		expect(generation.error.value).toBe("Lost connection while polling for job status.");
		await vi.advanceTimersByTimeAsync(4000);
		expect(call).toHaveBeenCalledTimes(4);
		unmount();
	});
});

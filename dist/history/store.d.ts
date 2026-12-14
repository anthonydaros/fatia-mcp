type Entry = Record<string, unknown> & {
    id: string;
};
export type Receipt = {
    id: string;
    committed_at: string;
    revision?: number;
};
export declare class LocalPrintHistory {
    private readonly file;
    constructor(file: string);
    private withDb;
    private write;
    recordAttempt(value: Entry & {
        printer: {
            model: string;
        };
        feature: string;
    }): Receipt;
    recordFeedback(value: Entry & {
        attempt_id: string;
    }): Receipt;
    approve(value: Entry & {
        profile_id: string;
        attempt_id: string;
        feedback_id: string;
        expected_revision: number;
    }, validate: (attempt: Entry, feedback: Entry) => void): Receipt;
    search(query: {
        attempt_id?: string;
        model?: string;
        feature?: string;
        source_sha256?: string;
        brand?: string;
        product?: string;
    }): {
        feedback: (Record<string, unknown> & {
            id: string;
        } & Receipt)[];
        revisions: (Record<string, unknown> & {
            id: string;
        } & Receipt)[];
        id: string;
        committed_at: string;
        revision?: number;
    }[];
}
export {};

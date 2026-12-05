export class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

const REFERENCE_CODES = ['ER_NO_REFERENCED_ROW', 'ER_NO_REFERENCED_ROW_2', 'ER_ROW_IS_REFERENCED', 'ER_ROW_IS_REFERENCED_2', '23503'];
const RULE_CODES = ['ER_CHECK_CONSTRAINT_VIOLATED', 'ER_CONSTRAINT_FAILED', 'ER_DATA_TOO_LONG', 'ER_WARN_DATA_OUT_OF_RANGE', 'ER_TRUNCATED_WRONG_VALUE', 'ER_BAD_NULL_ERROR', '23514', '22001', '22P02', '23502', '22003'];

export function httpErrorFromDb(e) {
    if (e?.code === 'ER_DUP_ENTRY' || e?.code === '23505')
        return new HttpError(409, 'That record already exists.');
    if (REFERENCE_CODES.includes(e?.code))
        return new HttpError(400, 'This refers to a record that does not exist, or is still in use.');
    if (RULE_CODES.includes(e?.code))
        return new HttpError(400, 'The data breaks a rule.');
    return null;
}

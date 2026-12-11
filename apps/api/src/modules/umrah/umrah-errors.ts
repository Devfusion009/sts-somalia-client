import { HttpException } from "@nestjs/common";
import { UMRAH_ERROR_CODES, UMRAH_ERROR_STATUS, type UmrahErrorCode } from "@sts/shared-types";
import { dbException } from "../../common/errors/db-error";

type RpcError = { code?: string; message: string; details?: string | null; hint?: string | null };

/**
 * Umrah commands raise a human message with a stable code in DETAIL. The
 * code travels to the client as `appCode`; anything else is a database fault
 * and is answered with the fallback.
 */
export function umrahRpcException(error: RpcError, fallback: string): HttpException {
  if (error.code === "P0001") {
    const code = (UMRAH_ERROR_CODES as readonly string[]).includes(error.details ?? "") ? (error.details as UmrahErrorCode) : undefined;
    const status = (code && UMRAH_ERROR_STATUS[code]) || 400;
    return new HttpException({ message: error.message, code: code ?? null, statusCode: status }, status);
  }
  return dbException(error, fallback);
}

export function throwIfUmrahRpcError(error: RpcError | null, fallback: string): void {
  if (error) throw umrahRpcException(error, fallback);
}

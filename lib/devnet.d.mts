import { type Schedule } from './schedule.js';
export { vest, type Schedule } from './schedule.js';
export interface Launch {
    owner: string;
    name: string;
    symbol: string;
    supply: string;
    decimals: number;
    commitment: string;
    uri?: string;
    /** Classic SPL stores the name and symbol in the public memo only. */
    classic?: boolean;
}
export interface Memo {
    owner: string;
    mint: string;
    commitment: string;
}
export interface Vesting extends Schedule {
    owner: string;
    mint: string;
    recipient: string;
}
export interface Preview {
    readonly kind: 'launch' | 'memo' | 'vesting';
    readonly owner: string;
    readonly mint: string;
    readonly base64: string;
    readonly lastValidBlockHeight: number;
    readonly feeLamports: number;
    /** Known account rent paid directly by the launch instruction. */
    readonly rentLamports: number;
    /** Net SOL debit observed in simulation, including fees, rent and protocol costs. */
    readonly estimatedDebitLamports: number;
    /** Total token debit including Streamflow fees, set only for vesting. */
    readonly tokenDebit?: string;
    readonly stream?: string;
    readonly explorer: string;
}
export declare function buildLaunch(input: Launch): Promise<Preview>;
/** A memo proves the wallet made a statement. It does not prove creator status. */
export declare function buildMemo(input: Memo): Promise<Preview>;
/** Streamflow V2 metadata PDA avoids a secondary signer. No revocation or transfer rights. */
export declare function buildVesting(input: Vesting): Promise<Preview>;
/** Call directly from the Connect button. Does not request any transaction. */
export declare function connectDevnet(): Promise<string>;
export interface Submission {
    signature: string;
    explorer: string;
    confirmed: boolean;
}
/** Accepts only an original, unspent preview, from a separate explicit approval click. */
export declare function submitDevnet(q: Preview): Promise<Submission>;

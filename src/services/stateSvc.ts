export enum MatchState {
    IDLE = 'IDLE',
    HAS_ONE_IMAGE = 'HAS_ONE_IMAGE',
    READY_TO_VALIDATE = 'READY_TO_VALIDATE'
}

export interface GroupState {
    state: MatchState;
    timer?: NodeJS.Timeout;
    imageBuffer1?: Buffer;
    imageBuffer2?: Buffer;
}

export class StateService {
    // In-memory store: Group ID -> GroupState
    private static states: Map<string, GroupState> = new Map();

    private static readonly TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes to upload both images

    static getGroupState(groupId: string): GroupState {
        if (!this.states.has(groupId)) {
            this.states.set(groupId, { state: MatchState.IDLE });
        }
        return this.states.get(groupId)!;
    }

    /**
     * Stores an image buffer for the group. Returns the updated state.
     */
    static addImage(groupId: string, buffer: Buffer): GroupState {
        const group = this.getGroupState(groupId);

        if (group.state === MatchState.IDLE) {
            group.imageBuffer1 = buffer;
            group.state = MatchState.HAS_ONE_IMAGE;
            this.resetTimer(groupId, group);
        } else if (group.state === MatchState.HAS_ONE_IMAGE) {
            group.imageBuffer2 = buffer;
            group.state = MatchState.READY_TO_VALIDATE;
            this.clearTimer(group);
        }

        return group;
    }

    static resetState(groupId: string) {
        const group = this.states.get(groupId);
        if (group) {
            this.clearTimer(group);
        }
        this.states.set(groupId, { state: MatchState.IDLE });
    }

    private static clearTimer(group: GroupState) {
        if (group.timer) clearTimeout(group.timer);
        group.timer = undefined;
    }

    private static resetTimer(groupId: string, group: GroupState) {
        this.clearTimer(group);
        group.timer = setTimeout(() => {
            console.log(`Timeout waiting for second image in group ${groupId}. Resetting state.`);
            this.resetState(groupId);
        }, this.TIMEOUT_MS);
    }
}

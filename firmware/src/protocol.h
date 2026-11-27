// =============================================================================
//  protocol.h — ASCII serial protocol v1 (the brainstem's afferent/efferent
//  language)
//
//  Both Serial (native USB CDC) and Serial0 (UART0 bridge, same baud) feed
//  ONE shared line-assembler; every outbound line is emitted on BOTH
//  streams, LF-terminated.  Verbs are case-insensitive; whitespace is
//  tolerated; lines are limited to 64 characters.
//
//    bare CSV "90,88,45,120,10,170"   full-pose targets (no ack; ~30 Hz)
//    S<j> <deg>   set single joint        → "# OK S<j> <deg>"
//    T<j> <trim>  persist joint trim      → "# OK T<j> <trim>"
//    M<0|1>       mirror flag, persisted  → "# OK M<0|1>"
//    R            relax (go limp)         → "# OK R"
//    N            neutral (ease to 90°)   → "# OK N"
//    ?            request status          → status line
//    # ...        app comment             → ignored silently
//    anything else/unparseable            → "# ERR <message>"
// =============================================================================

#ifndef HOMUNCULUS_PROTOCOL_H
#define HOMUNCULUS_PROTOCOL_H

namespace protocol {

// Drain both serial streams into the shared line-assembler and dispatch any
// complete lines.  Non-blocking; call from loop().
void poll();

// Boot/status line on both streams:
//   # HOMUNCULUS fw=<v> joints=<n> mirror=<m> trims=<t0>,...,<t5>
//   pca9685=ok|missing
void emitStatus();

// "# ERR <message>" on both streams.
void emitError(const char* message);

}  // namespace protocol

#endif  // HOMUNCULUS_PROTOCOL_H

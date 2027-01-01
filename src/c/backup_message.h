// Reads a backup message from the phone, and sends the answer.
#pragma once
#include <pebble.h>

#include "backup.h"

// False, reading nothing, for any other message. The request's data stays the message's.
bool backup_read(DictionaryIterator *message, BackupRequest *request);
// False while another message is on its way: try again after it. Any other failure is given up: the phone
// asks again.
bool backup_send(const BackupAnswer *answer);

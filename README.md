# phone-normalizer-fast

[![make.fun u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/eightman999/phone-normalizer-fast/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/eightman999/phone-normalizer-fast/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)

An entry for [make.fun's u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984).

`main.ts` reads each `/input/<id>.in` file of messy international phone numbers and writes one line per input line to `/output/<id>.out`: the number in E.164 form or INVALID. It follows the seven steps of the brief exactly: drop a valid extension tail, strip noise, take at most one international prefix (+, 00 or 011, or the ten-digit North American rule), match one of the 46 calling codes, drop one trunk 0 where the table gives one, and check the national number length and leading digit.

var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};


import { exit, SOURCE_INPUT as SOURCE_INPUT4, loadScriptHash as loadScriptHash4 } from "@ckb-js-std/bindings";


import { hex } from "@ckb-js-std/bindings";
if (!ArrayBuffer.prototype.hasOwnProperty("toJSON")) {
  Object.defineProperty(ArrayBuffer.prototype, "toJSON", {
    value: function() {
      return `0x${hex.encode(this)}`;
    },
    enumerable: false,
    writable: true,
    configurable: true
  });
}
function bytesConcat(...args) {
  return bytesConcatTo(new ArrayBuffer(0), ...args);
}
function bytesConcatTo(result, ...args) {
  const totalLength = args.reduce((sum, arr) => sum + arr.byteLength, result.byteLength);
  const newResult = new Uint8Array(totalLength);
  newResult.set(new Uint8Array(result), 0);
  let offset = result.byteLength;
  for (const arg of args) {
    newResult.set(new Uint8Array(arg), offset);
    offset += arg.byteLength;
  }
  return newResult.buffer;
}
function bytesEq(a, b) {
  if (a === b) {
    return true;
  }
  if (a.byteLength !== b.byteLength) {
    return false;
  }
  if (a.byteLength % 8 == 0) {
    const aBigUint64Array = new BigUint64Array(a);
    const bBigUint64Array = new BigUint64Array(b);
    for (let i = 0; i < aBigUint64Array.length; i++) {
      if (aBigUint64Array[i] !== bBigUint64Array[i]) {
        return false;
      }
    }
    return true;
  } else {
    const aUint8Array = new Uint8Array(a);
    const bUint8Array = new Uint8Array(b);
    for (let i = 0; i < aUint8Array.length; i++) {
      if (aUint8Array[i] !== bUint8Array[i]) {
        return false;
      }
    }
    return true;
  }
}


var barrel_exports = {};
__export(barrel_exports, {
  Bool: () => Bool,
  BoolOpt: () => BoolOpt,
  BoolVec: () => BoolVec,
  Byte16: () => Byte16,
  Byte16Opt: () => Byte16Opt,
  Byte16Vec: () => Byte16Vec,
  Byte32: () => Byte32,
  Byte32Opt: () => Byte32Opt,
  Byte32Vec: () => Byte32Vec,
  Byte4: () => Byte4,
  Byte4Opt: () => Byte4Opt,
  Byte4Vec: () => Byte4Vec,
  Byte8: () => Byte8,
  Byte8Opt: () => Byte8Opt,
  Byte8Vec: () => Byte8Vec,
  Bytes: () => Bytes,
  BytesOpt: () => BytesOpt,
  BytesVec: () => BytesVec,
  Codec: () => Codec,
  Entity: () => Entity,
  String: () => String,
  StringOpt: () => StringOpt,
  StringVec: () => StringVec,
  Uint128: () => Uint128,
  Uint128Opt: () => Uint128Opt,
  Uint128Vec: () => Uint128Vec,
  Uint16: () => Uint16,
  Uint16Opt: () => Uint16Opt,
  Uint16Vec: () => Uint16Vec,
  Uint256: () => Uint256,
  Uint256Opt: () => Uint256Opt,
  Uint256Vec: () => Uint256Vec,
  Uint32: () => Uint32,
  Uint32Opt: () => Uint32Opt,
  Uint32Vec: () => Uint32Vec,
  Uint512: () => Uint512,
  Uint512Opt: () => Uint512Opt,
  Uint512Vec: () => Uint512Vec,
  Uint64: () => Uint64,
  Uint64Opt: () => Uint64Opt,
  Uint64Vec: () => Uint64Vec,
  Uint8: () => Uint8,
  Uint8Opt: () => Uint8Opt,
  Uint8Vec: () => Uint8Vec,
  array: () => array,
  bigInt: () => bigInt,
  byteVec: () => byteVec,
  codec: () => codec,
  dynItemVec: () => dynItemVec,
  fixedItemVec: () => fixedItemVec,
  option: () => option,
  struct: () => struct,
  table: () => table,
  uint: () => uint,
  uintNumber: () => uintNumber,
  union: () => union,
  vector: () => vector
});


function numFromBytes(bytes) {
  let result = 0n;
  const length = bytes.byteLength;
  if (length === 1) {
    result = BigInt(new Uint8Array(bytes)[0]);
  } else if (length === 2) {
    result = BigInt(new DataView(bytes).getUint16(0, true));
  } else if (length === 4) {
    result = BigInt(new DataView(bytes).getUint32(0, true));
  } else if (length === 8) {
    result = new DataView(bytes).getBigUint64(0, true);
  } else if (length % 8 === 0) {
    let view = new DataView(bytes);
    for (let i = 0; i < length / 8; i++) {
      result += view.getBigUint64(i * 8, true) << BigInt(i * 64);
    }
  } else {
    throw new Error("Invalid bytes in numFromBytes");
  }
  return result;
}
function numToBytes(val, bytes) {
  const result = new ArrayBuffer(bytes);
  const view = new DataView(result);
  if (bytes === 1) {
    view.setUint8(0, Number(val));
  } else if (bytes === 2) {
    view.setUint16(0, Number(val), true);
  } else if (bytes === 4) {
    view.setUint32(0, Number(val), true);
  } else if (bytes === 8) {
    view.setBigUint64(0, BigInt(val), true);
  } else if (bytes % 8 === 0) {
    const mask = BigInt(0xffffffffffffffffn);
    const bigVal = BigInt(val);
    for (let i = 0; i < bytes / 8; i++) {
      const item = bigVal >> BigInt(i * 64) & mask;
      view.setBigUint64(i * 8, item, true);
    }
  } else {
    throw new Error("Invalid value in numToBytes");
  }
  return result;
}


var Codec = class _Codec {
  constructor(encode, decode, byteLength) {
    this.encode = encode;
    this.decode = decode;
    this.byteLength = byteLength;
  }
  static from({ encode, decode, byteLength }) {
    return new _Codec((encodable) => {
      const encoded = encode(encodable);
      if (byteLength !== void 0 && encoded.byteLength !== byteLength) {
        throw new Error(`Codec.encode: expected byte length ${byteLength}, got ${encoded.byteLength}`);
      }
      return encoded;
    }, (decodable) => {
      const decodableBytes = decodable;
      if (byteLength !== void 0 && decodableBytes.byteLength !== byteLength) {
        throw new Error(`Codec.decode: expected byte length ${byteLength}, got ${decodableBytes.byteLength}`);
      }
      return decode(decodable);
    }, byteLength);
  }
  map({ inMap, outMap }) {
    return new _Codec((encodable) => this.encode(inMap ? inMap(encodable) : encodable), (buffer) => outMap ? outMap(this.decode(buffer)) : this.decode(buffer), this.byteLength);
  }
  mapIn(map) {
    return this.map({ inMap: map });
  }
  mapOut(map) {
    return this.map({ outMap: map });
  }
};
function uint32To(numLike) {
  return numToBytes(numLike, 4);
}
function uint32From(bytesLike) {
  return Number(numFromBytes(bytesLike));
}
function fixedItemVec(itemCodec) {
  const itemByteLength = itemCodec.byteLength;
  if (itemByteLength === void 0) {
    throw new Error("fixedItemVec: itemCodec requires a byte length");
  }
  return Codec.from({
    encode(userDefinedItems) {
      try {
        let result = new ArrayBuffer(0);
        result = bytesConcatTo(result, uint32To(userDefinedItems.length));
        for (const item of userDefinedItems) {
          result = bytesConcatTo(result, itemCodec.encode(item));
        }
        return result;
      } catch (e) {
        throw new Error(`fixedItemVec(${e?.toString()})`);
      }
    },
    decode(buffer) {
      const value = buffer;
      if (value.byteLength < 4) {
        throw new Error(`fixedItemVec: too short buffer, expected at least 4 bytes, but got ${value.byteLength}`);
      }
      const itemCount = uint32From(value.slice(0, 4));
      const byteLength = 4 + itemCount * itemByteLength;
      if (value.byteLength !== byteLength) {
        throw new Error(`fixedItemVec: invalid buffer size, expected ${byteLength}, but got ${value.byteLength}`);
      }
      try {
        const decodedArray = [];
        for (let offset = 4; offset < byteLength; offset += itemByteLength) {
          decodedArray.push(itemCodec.decode(value.slice(offset, offset + itemByteLength)));
        }
        return decodedArray;
      } catch (e) {
        throw new Error(`fixedItemVec(${e?.toString()})`);
      }
    }
  });
}
function dynItemVec(itemCodec) {
  return Codec.from({
    encode(userDefinedItems) {
      try {
        let offset = 4 + userDefinedItems.length * 4;
        let header = new ArrayBuffer(0);
        let body = new ArrayBuffer(0);
        for (const item of userDefinedItems) {
          const encoded = itemCodec.encode(item);
          header = bytesConcatTo(header, uint32To(offset));
          body = bytesConcatTo(body, encoded);
          offset += encoded.byteLength;
        }
        const packedTotalSize = uint32To(header.byteLength + body.byteLength + 4);
        return bytesConcat(packedTotalSize, header, body);
      } catch (e) {
        throw new Error(`dynItemVec(${e?.toString()})`);
      }
    },
    decode(buffer) {
      const value = buffer;
      if (value.byteLength < 4) {
        throw new Error(`dynItemVec: too short buffer, expected at least 4 bytes, but got ${value.byteLength}`);
      }
      const byteLength = uint32From(value.slice(0, 4));
      if (byteLength !== value.byteLength) {
        throw new Error(`dynItemVec: invalid buffer size, expected ${byteLength}, but got ${value.byteLength}`);
      }
      if (byteLength === 4) {
        return [];
      }
      const offset = uint32From(value.slice(4, 8));
      const itemCount = (offset - 4) / 4;
      const offsets = Array.from(new Array(itemCount), (_, index) => uint32From(value.slice(4 + index * 4, 8 + index * 4)));
      offsets.push(byteLength);
      try {
        const decodedArray = [];
        for (let index = 0; index < offsets.length - 1; index++) {
          const start = offsets[index];
          const end = offsets[index + 1];
          const itemBuffer = value.slice(start, end);
          decodedArray.push(itemCodec.decode(itemBuffer));
        }
        return decodedArray;
      } catch (e) {
        throw new Error(`dynItemVec(${e?.toString()})`);
      }
    }
  });
}
function vector(itemCodec) {
  if (itemCodec.byteLength !== void 0) {
    return fixedItemVec(itemCodec);
  }
  return dynItemVec(itemCodec);
}
function option(innerCodec) {
  return Codec.from({
    encode(userDefinedOrNull) {
      if (userDefinedOrNull == null) {
        return new ArrayBuffer(0);
      }
      try {
        return innerCodec.encode(userDefinedOrNull);
      } catch (e) {
        throw new Error(`option(${e?.toString()})`);
      }
    },
    decode(buffer) {
      const value = buffer;
      if (value.byteLength === 0) {
        return void 0;
      }
      try {
        return innerCodec.decode(buffer);
      } catch (e) {
        throw new Error(`option(${e?.toString()})`);
      }
    }
  });
}
function byteVec(codec2) {
  return Codec.from({
    encode(userDefined) {
      try {
        const payload = codec2.encode(userDefined);
        const byteLength = uint32To(payload.byteLength);
        return bytesConcat(byteLength, payload);
      } catch (e) {
        throw new Error(`byteVec(${e?.toString()})`);
      }
    },
    decode(buffer) {
      const value = buffer;
      if (value.byteLength < 4) {
        throw new Error(`byteVec: too short buffer, expected at least 4 bytes, but got ${value.byteLength}`);
      }
      const byteLength = uint32From(value.slice(0, 4));
      if (byteLength !== value.byteLength - 4) {
        throw new Error(`byteVec: invalid buffer size, expected ${byteLength}, but got ${value.byteLength}`);
      }
      try {
        return codec2.decode(value.slice(4));
      } catch (e) {
        throw new Error(`byteVec(${e?.toString()})`);
      }
    }
  });
}
function table(codecLayout) {
  const keys = Object.keys(codecLayout);
  return Codec.from({
    encode(object) {
      let offset = 4 + keys.length * 4;
      let header = new ArrayBuffer(0);
      let body = new ArrayBuffer(0);
      for (const key of keys) {
        try {
          const encoded = codecLayout[key].encode(object[key]);
          header = bytesConcatTo(header, uint32To(offset));
          body = bytesConcatTo(body, encoded);
          offset += encoded.byteLength;
        } catch (e) {
          throw new Error(`table.${key}(${e?.toString()})`);
        }
      }
      const packedTotalSize = uint32To(header.byteLength + body.byteLength + 4);
      return bytesConcat(packedTotalSize, header, body);
    },
    decode(buffer) {
      const value = buffer;
      if (value.byteLength < 4) {
        throw new Error(`table: too short buffer, expected at least 4 bytes, but got ${value.byteLength}`);
      }
      const byteLength = uint32From(value.slice(0, 4));
      if (byteLength !== value.byteLength) {
        throw new Error(`table: invalid buffer size, expected ${byteLength}, but got ${value.byteLength}`);
      }
      const offsets = keys.map((_, index) => uint32From(value.slice(4 + index * 4, 8 + index * 4)));
      offsets.push(byteLength);
      const object = {};
      for (let i = 0; i < offsets.length - 1; i++) {
        const start = offsets[i];
        const end = offsets[i + 1];
        const field = keys[i];
        const codec2 = codecLayout[field];
        const payload = value.slice(start, end);
        try {
          Object.assign(object, { [field]: codec2.decode(payload) });
        } catch (e) {
          throw new Error(`table.${field}(${e?.toString()})`);
        }
      }
      return object;
    }
  });
}
function union(codecLayout, fields) {
  const keys = Object.keys(codecLayout);
  return Codec.from({
    encode({ type, value }) {
      const typeStr = type.toString();
      const codec2 = codecLayout[typeStr];
      if (!codec2) {
        throw new Error(`union: invalid type, expected ${keys.toString()}, but got ${typeStr}`);
      }
      const fieldId = fields ? fields[typeStr] ?? -1 : keys.indexOf(typeStr);
      if (fieldId < 0) {
        throw new Error(`union: invalid field id ${fieldId} of ${typeStr}`);
      }
      const header = uint32To(fieldId);
      try {
        const body = codec2.encode(value);
        return bytesConcat(header, body);
      } catch (e) {
        throw new Error(`union.(${typeStr})(${e?.toString()})`);
      }
    },
    decode(buffer) {
      const value = buffer;
      const fieldIndex = uint32From(value.slice(0, 4));
      const keys2 = Object.keys(codecLayout);
      const field = (() => {
        if (!fields) {
          return keys2[fieldIndex];
        }
        const entry = Object.entries(fields).find(([, id]) => id === fieldIndex);
        return entry?.[0];
      })();
      if (!field) {
        if (!fields) {
          throw new Error(`union: unknown union field index ${fieldIndex}, only ${keys2.toString()} are allowed`);
        }
        const fieldKeys = Object.keys(fields);
        throw new Error(`union: unknown union field index ${fieldIndex}, only ${fieldKeys.toString()} and ${keys2.toString()} are allowed`);
      }
      return {
        type: field,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        value: codecLayout[field].decode(value.slice(4))
      };
    }
  });
}
function struct(codecLayout) {
  const codecArray = Object.values(codecLayout);
  const keys = Object.keys(codecLayout);
  return Codec.from({
    byteLength: codecArray.reduce((acc, codec2) => {
      if (codec2.byteLength === void 0) {
        throw new Error("struct: all fields must be fixed-size");
      }
      return acc + codec2.byteLength;
    }, 0),
    encode(object) {
      let bytes = new ArrayBuffer(0);
      for (const key of keys) {
        try {
          const encoded = codecLayout[key].encode(object[key]);
          bytes = bytesConcatTo(bytes, encoded);
        } catch (e) {
          throw new Error(`struct.${key}(${e?.toString()})`);
        }
      }
      return bytes;
    },
    decode(buffer) {
      const value = buffer;
      const object = {};
      let offset = 0;
      Object.entries(codecLayout).forEach(([key, codec2]) => {
        const payload = value.slice(offset, offset + codec2.byteLength);
        try {
          Object.assign(object, { [key]: codec2.decode(payload) });
        } catch (e) {
          throw new Error(`struct.${key}(${e.toString()})`);
        }
        offset = offset + codec2.byteLength;
      });
      return object;
    }
  });
}
function array(itemCodec, itemCount) {
  if (itemCodec.byteLength === void 0) {
    throw new Error("array: itemCodec requires a byte length");
  }
  const byteLength = itemCodec.byteLength * itemCount;
  return Codec.from({
    byteLength,
    encode(items) {
      try {
        let bytes = new ArrayBuffer(0);
        for (const item of items) {
          bytes = bytesConcatTo(bytes, itemCodec.encode(item));
        }
        return bytes;
      } catch (e) {
        throw new Error(`array(${e?.toString()})`);
      }
    },
    decode(buffer) {
      const value = buffer;
      if (value.byteLength != byteLength) {
        throw new Error(`array: invalid buffer size, expected ${byteLength}, but got ${value.byteLength}`);
      }
      try {
        const result = [];
        for (let i = 0; i < value.byteLength; i += itemCodec.byteLength) {
          result.push(itemCodec.decode(value.slice(i, i + itemCodec.byteLength)));
        }
        return result;
      } catch (e) {
        throw new Error(`array(${e?.toString()})`);
      }
    }
  });
}
function uint(byteLength, littleEndian = false) {
  return Codec.from({
    byteLength,
    encode: (numLike) => {
      return numToBytes(numLike, byteLength);
    },
    decode: (buffer) => {
      return numFromBytes(buffer);
    }
  });
}
function bigInt(byteLength, littleEndian = false) {
  return Codec.from({
    byteLength,
    encode: (numLike) => {
      return numToBytes(numLike, byteLength);
    },
    decode: (buffer) => {
      return numFromBytes(buffer);
    }
  });
}
function uintNumber(byteLength, littleEndian = false) {
  if (byteLength > 4) {
    throw new Error("uintNumber: byteLength must be less than or equal to 4");
  }
  return uint(byteLength, littleEndian).map({
    outMap: (num) => Number(num)
  });
}


var CKB_BLAKE2B_PERSONAL = "ckb-default-hash";


import { Blake2b } from "@ckb-js-std/bindings";
var HasherCkb = class {
  /**
   * Creates an instance of Hasher.
   *
   * @param outLength - The output length of the hash in bytes. Default is 32.
   * @param personal - The personal string for the Blake2b algorithm. Default is CKB_BLAKE2B_PERSONAL.
   */
  constructor(outLength = 32, personal = CKB_BLAKE2B_PERSONAL) {
    this.hasher = new Blake2b(personal);
    this.outLength = outLength;
  }
  /**
   * Updates the hash with the given data.
   *
   * @param data - The data to update the hash with.
   * @returns The current Hasher instance for chaining.
   *
   * @example
   * ```typescript
   * const hasher = new Hasher();
   * hasher.update("some data").update("more data");
   * const hash = hasher.digest();
   * ```
   */
  update(data) {
    this.hasher.update(data);
    return this;
  }
  /**
   * Finalizes the hash and returns the digest.
   *
   * @returns The hash.
   *
   * @example
   * ```typescript
   * const hasher = new Hasher();
   * hasher.update("some data");
   * const hash = hasher.digest();
   * ```
   */
  digest() {
    let result = this.hasher.finalize();
    return result.slice(0, this.outLength);
  }
};
function hashCkb(...data) {
  const hasher = new HasherCkb();
  data.forEach((d) => hasher.update(d));
  return hasher.digest();
}
function hashTypeId(cellInputLike, outputIndex) {
  return hashCkb(CellInput.from(cellInputLike).toBytes(), numToBytes(outputIndex, 8));
}


var Entity = class {
  /**
   * Generate a base class of CCC to create a serializable instance.
   * This should be used with the {@link codec} decorator.
   * @public
   */
  static Base() {
    class Impl {
      /**
       * Encode the entity into bytes
       * @public
       * @param entity - The entity to encode
       * @returns The encoded bytes
       * @throws Will throw an error if the entity is not serializable
       */
      static encode(entity) {
        throw new Error("encode not implemented, use @ccc.mol.codec to decorate your type");
      }
      /**
       * Decode the entity from bytes
       * @public
       * @param bytes - The bytes to decode
       * @returns The decoded entity
       * @throws Will throw an error if the entity is not serializable
       */
      static decode(bytes) {
        throw new Error("decode not implemented, use @ccc.mol.codec to decorate your type");
      }
      /**
       * Create an entity from bytes
       * @public
       * @param bytes - The bytes to create the entity from
       * @returns The created entity
       * @throws Will throw an error if the entity is not serializable
       */
      static fromBytes(bytes) {
        throw new Error("fromBytes not implemented, use @ccc.mol.codec to decorate your type");
      }
      /**
       * Create an entity from a serializable object
       * @public
       * @param entity - The serializable object to create the entity from
       * @returns The created entity
       * @throws Will throw an error if the entity is not serializable
       */
      static from(entity) {
        throw new Error("from not implemented");
      }
      /**
       * Convert the entity to bytes
       * @public
       * @returns The bytes representation of the entity
       */
      toBytes() {
        return this.constructor.encode(this);
      }
      /**
       * Create a clone of the entity
       * @public
       * @returns A clone of the entity
       */
      clone() {
        return this.constructor.fromBytes(this.toBytes());
      }
      /**
       * Check if the entity is equal to another entity
       * @public
       * @param other - The other entity to compare with
       * @returns True if the entities are equal, false otherwise
       */
      eq(other) {
        if (this === other) {
          return true;
        }
        return bytesEq(
          this.toBytes(),
          /* eslint-disable @typescript-eslint/no-unsafe-call, @typescript-eslint/no-explicit-any */
          (this.constructor?.from(other) ?? other).toBytes()
        );
      }
      /**
       * Calculate the hash of the entity
       * @public
       * @returns The hash of the entity
       */
      hash() {
        return hashCkb(this.toBytes());
      }
    }
    return Impl;
  }
};
function codec(codec2) {
  return function(Constructor) {
    return class Extended extends Constructor {
      static {
        this.byteLength = codec2.byteLength;
      }
      static encode(encodable) {
        return codec2.encode(encodable);
      }
      static decode(bytesLike) {
        return Constructor.from(codec2.decode(bytesLike));
      }
      static fromBytes(bytes) {
        return Constructor.from(codec2.decode(bytes));
      }
    };
  };
}


import { TextEncoder, TextDecoder } from "@ckb-js-std/bindings";
var Uint8 = uintNumber(1, true);
var Uint8Opt = option(Uint8);
var Uint8Vec = vector(Uint8);
var Uint16 = uintNumber(2, true);
var Uint16Opt = option(Uint16);
var Uint16Vec = vector(Uint16);
var Uint32 = uintNumber(4, true);
var Uint32Opt = option(Uint32);
var Uint32Vec = vector(Uint32);
var Uint64 = uint(8, true);
var Uint64Opt = option(Uint64);
var Uint64Vec = vector(Uint64);
var Uint128 = uint(16, true);
var Uint128Opt = option(Uint128);
var Uint128Vec = vector(Uint128);
var Uint256 = uint(32, true);
var Uint256Opt = option(Uint256);
var Uint256Vec = vector(Uint256);
var Uint512 = uint(64, true);
var Uint512Opt = option(Uint512);
var Uint512Vec = vector(Uint512);
var Bytes = byteVec({
  encode: (value) => value,
  decode: (buffer) => buffer
});
var BytesOpt = option(Bytes);
var BytesVec = vector(Bytes);
var Bool = Codec.from({
  byteLength: 1,
  encode: (value) => value ? new Uint8Array([1]).buffer : new Uint8Array([0]).buffer,
  decode: (buffer) => new Uint8Array(buffer)[0] !== 0
});
var BoolOpt = option(Bool);
var BoolVec = vector(Bool);
var Byte4 = Codec.from({
  byteLength: 4,
  encode: (value) => value,
  decode: (buffer) => buffer
});
var Byte4Opt = option(Byte4);
var Byte4Vec = vector(Byte4);
var Byte8 = Codec.from({
  byteLength: 8,
  encode: (value) => value,
  decode: (buffer) => buffer
});
var Byte8Opt = option(Byte8);
var Byte8Vec = vector(Byte8);
var Byte16 = Codec.from({
  byteLength: 16,
  encode: (value) => value,
  decode: (buffer) => buffer
});
var Byte16Opt = option(Byte16);
var Byte16Vec = vector(Byte16);
var Byte32 = Codec.from({
  byteLength: 32,
  encode: (value) => value,
  decode: (buffer) => buffer
});
var Byte32Opt = option(Byte32);
var Byte32Vec = vector(Byte32);
var String = byteVec({
  encode: (value) => {
    return new TextEncoder().encode(value);
  },
  decode: (buffer) => new TextDecoder().decode(new Uint8Array(buffer))
});
var StringVec = vector(String);
var StringOpt = option(String);


var __decorate = function(decorators, target, key, desc) {
  var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
  if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
  else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
  return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var RawHeader_1;
var Header_1;
var RawHeader = RawHeader_1 = class RawHeader2 extends barrel_exports.Entity.Base() {
  /**
   * Creates an instance of RawHeader.
   *
   * @param version - The version of the block.
   * @param compact_target - The difficulty of the PoW puzzle represented in compact target format.
   * @param timestamp - A Unix time timestamp in milliseconds.
   * @param number - The block height.
   * @param epoch - Current epoch information.
   * @param parent_hash - The hash of the parent block.
   * @param transactions_root - The hash of concatenated transaction hashes CBMT root and transaction witness hashes CBMT root.
   * @param proposals_hash - The hash of concatenated proposal ids. (all zeros when proposals is empty)
   * @param extra_hash - The hash of concatenated hashes of uncle block headers. （all zeros when uncles is empty)
   * @param dao - Data containing DAO related information. Please refer to Nervos DAO RFC for details on this field.
   */
  constructor(version, compact_target, timestamp, number, epoch, parent_hash, transactions_root, proposals_hash, extra_hash, dao) {
    super();
    this.version = version;
    this.compact_target = compact_target;
    this.timestamp = timestamp;
    this.number = number;
    this.epoch = epoch;
    this.parent_hash = parent_hash;
    this.transactions_root = transactions_root;
    this.proposals_hash = proposals_hash;
    this.extra_hash = extra_hash;
    this.dao = dao;
  }
  /**
   * Creates an RawHeader instance from an RawHeaderLike object.
   *
   * @param rawHeader - An RawHeaderLike object or an instance of RawHeader.
   * @returns An RawHeader instance.
   *
   * @example
   * ```typescript
   * const rawHeader = RawPoint.from({ version: 0, ... dao: "0x..." });
   * ```
   */
  static from(rawHeader) {
    if (rawHeader instanceof RawHeader_1) {
      return rawHeader;
    }
    return new RawHeader_1(rawHeader.version, rawHeader.compact_target, rawHeader.timestamp, rawHeader.number, rawHeader.epoch, rawHeader.parent_hash, rawHeader.transactions_root, rawHeader.proposals_hash, rawHeader.extra_hash, rawHeader.dao);
  }
};
RawHeader = RawHeader_1 = __decorate([
  barrel_exports.codec(barrel_exports.struct({
    version: barrel_exports.Uint32,
    compact_target: barrel_exports.Uint32,
    timestamp: barrel_exports.Uint64,
    number: barrel_exports.Uint64,
    epoch: barrel_exports.Uint64,
    parent_hash: barrel_exports.Byte32,
    transactions_root: barrel_exports.Byte32,
    proposals_hash: barrel_exports.Byte32,
    extra_hash: barrel_exports.Byte32,
    dao: barrel_exports.Byte32
  }))
], RawHeader);
var Header = Header_1 = class Header2 extends barrel_exports.Entity.Base() {
  /**
   * Creates an instance of RawHeader.
   *
   * @param rawHeader - The raw header.
   * @param nonce - The nonce. Similar to the nonce in Bitcoin. Represent the solution of the PoW puzzle.
   */
  constructor(rawHeader, nonce) {
    super();
    this.rawHeader = rawHeader;
    this.nonce = nonce;
  }
  /**
   * Creates an Header instance from an HeaderLike object.
   *
   * @param header - A HeaderLike object or an instance of Header.
   * @returns A Header instance.
   *
   * @example
   * ```typescript
   * const header = Header.from({ rawHeader: {}, nonce: 1 });
   * ```
   */
  static from(header) {
    if (header instanceof Header_1) {
      return header;
    }
    return new Header_1(RawHeader.from(header.rawHeader), header.nonce);
  }
};
Header = Header_1 = __decorate([
  barrel_exports.codec(barrel_exports.struct({
    rawHeader: RawHeader,
    nonce: barrel_exports.Uint128
  }))
], Header);


var __decorate2 = function(decorators, target, key, desc) {
  var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
  if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
  else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
  return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var Script_1;
var HashTypeCodec = barrel_exports.Codec.from({
  byteLength: 1,
  encode: hashTypeToBytes,
  decode: hashTypeFromBytes
});
function hashTypeFrom(val) {
  if (val !== 1 && val !== 0 && val !== 2 && val !== 4) {
    throw new Error(`Invalid hash type ${val}`);
  }
  return val;
}
function hashTypeToBytes(hashType) {
  return new Uint8Array([hashTypeFrom(hashType)]).buffer;
}
function hashTypeFromBytes(bytes) {
  return hashTypeFrom(new Uint8Array(bytes)[0]);
}
var Script = Script_1 = class Script2 extends barrel_exports.Entity.Base() {
  /**
   * Creates an instance of Script.
   *
   * @param codeHash - The code hash of the script.
   * @param hashType - The hash type of the script.
   * @param args - The arguments for the script.
   */
  constructor(codeHash, hashType, args) {
    super();
    this.codeHash = codeHash;
    this.hashType = hashType;
    this.args = args;
  }
  get occupiedSize() {
    return 33 + this.args.byteLength;
  }
  /**
   * Clone a script.
   *
   * @returns A cloned Script instance.
   *
   * @example
   * ```typescript
   * const script1 = script0.clone();
   * ```
   */
  clone() {
    return new Script_1(this.codeHash, this.hashType, this.args);
  }
  /**
   * Creates a Script instance from a ScriptLike object.
   *
   * @param script - A ScriptLike object or an instance of Script.
   * @returns A Script instance.
   *
   * @example
   * ```typescript
   * const script = Script.from({
   *   codeHash: "0x1234...",
   *   hashType: "type",
   *   args: "0xabcd..."
   * });
   * ```
   */
  static from(script) {
    if (script instanceof Script_1) {
      return script;
    }
    return new Script_1(script.codeHash, hashTypeFrom(script.hashType), script.args);
  }
};
Script = Script_1 = __decorate2([
  barrel_exports.codec(barrel_exports.table({
    codeHash: barrel_exports.Byte32,
    hashType: HashTypeCodec,
    args: barrel_exports.Bytes
  }))
], Script);
var ScriptOpt = barrel_exports.option(Script);
var ScriptVec = barrel_exports.vector(Script);


function apply(transformer, value) {
  if (value == null) {
    return void 0;
  }
  return transformer(value);
}


var __decorate3 = function(decorators, target, key, desc) {
  var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
  if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
  else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
  return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var OutPoint_1;
var CellOutput_1;
var CellInput_1;
var CellDep_1;
var WitnessArgs_1;
var Transaction_1;
var OutPoint = OutPoint_1 = class OutPoint2 extends barrel_exports.Entity.Base() {
  /**
   * Creates an instance of OutPoint.
   *
   * @param txHash - The transaction hash.
   * @param index - The index of the output in the transaction.
   */
  constructor(txHash, index) {
    super();
    this.txHash = txHash;
    this.index = index;
  }
  /**
   * Creates an OutPoint instance from an OutPointLike object.
   *
   * @param outPoint - An OutPointLike object or an instance of OutPoint.
   * @returns An OutPoint instance.
   *
   * @example
   * ```typescript
   * const outPoint = OutPoint.from({ txHash: "0x...", index: 0 });
   * ```
   */
  static from(outPoint) {
    if (outPoint instanceof OutPoint_1) {
      return outPoint;
    }
    return new OutPoint_1(outPoint.txHash, outPoint.index);
  }
};
OutPoint = OutPoint_1 = __decorate3([
  barrel_exports.codec(barrel_exports.struct({
    txHash: barrel_exports.Byte32,
    index: barrel_exports.Uint32
  }))
], OutPoint);
var CellOutput = CellOutput_1 = class CellOutput2 extends barrel_exports.Entity.Base() {
  /**
   * Creates an instance of CellOutput.
   *
   * @param capacity - The capacity of the cell.
   * @param lock - The lock script of the cell.
   * @param type - The optional type script of the cell.
   */
  constructor(capacity, lock, type) {
    super();
    this.capacity = capacity;
    this.lock = lock;
    this.type = type;
  }
  get occupiedSize() {
    return 8 + this.lock.occupiedSize + (this.type?.occupiedSize ?? 0);
  }
  /**
   * Creates a CellOutput instance from a CellOutputLike object.
   *
   * @param cellOutput - A CellOutputLike object or an instance of CellOutput.
   * @returns A CellOutput instance.
   *
   * @example
   * ```typescript
   * const cellOutput = CellOutput.from({
   *   capacity: 1000n,
   *   lock: { codeHash: "0x...", hashType: "type", args: "0x..." },
   *   type: { codeHash: "0x...", hashType: "type", args: "0x..." }
   * });
   * ```
   */
  static from(cellOutput) {
    if (cellOutput instanceof CellOutput_1) {
      return cellOutput;
    }
    return new CellOutput_1(cellOutput.capacity, Script.from(cellOutput.lock), apply(Script.from, cellOutput.type));
  }
};
CellOutput = CellOutput_1 = __decorate3([
  barrel_exports.codec(barrel_exports.table({
    capacity: barrel_exports.Uint64,
    lock: Script,
    type: ScriptOpt
  }))
], CellOutput);
var CellOutputVec = barrel_exports.vector(CellOutput);
var CellInput = CellInput_1 = class CellInput2 extends barrel_exports.Entity.Base() {
  /**
   * Creates an instance of CellInput.
   *
   * @param previousOutput - The previous outpoint of the cell.
   * @param since - The since value of the cell input.
   * @param cellOutput - The optional cell output associated with the cell input.
   * @param outputData - The optional output data associated with the cell input.
   */
  constructor(previousOutput, since, cellOutput, outputData) {
    super();
    this.previousOutput = previousOutput;
    this.since = since;
    this.cellOutput = cellOutput;
    this.outputData = outputData;
  }
  /**
   * Creates a CellInput instance from a CellInputLike object.
   *
   * @param cellInput - A CellInputLike object or an instance of CellInput.
   * @returns A CellInput instance.
   *
   * @example
   * ```typescript
   * const cellInput = CellInput.from({
   *   previousOutput: { txHash: "0x...", index: 0 },
   *   since: 0n
   * });
   * ```
   */
  static from(cellInput) {
    if (cellInput instanceof CellInput_1) {
      return cellInput;
    }
    return new CellInput_1(OutPoint.from(cellInput.previousOutput), cellInput.since ?? 0, apply(CellOutput.from, cellInput.cellOutput), cellInput.outputData ?? void 0);
  }
};
CellInput = CellInput_1 = __decorate3([
  barrel_exports.codec(barrel_exports.struct({
    since: barrel_exports.Uint64,
    previousOutput: OutPoint
  }).mapIn((encodable) => ({
    ...encodable,
    since: encodable.since ?? 0
  })))
], CellInput);
var CellInputVec = barrel_exports.vector(CellInput);
var CellDep = CellDep_1 = class CellDep2 extends barrel_exports.Entity.Base() {
  /**
   * Creates an instance of CellDep.
   *
   * @param outPoint - The outpoint of the cell dependency.
   * @param depType - The dependency type.
   */
  constructor(outPoint, depType) {
    super();
    this.outPoint = outPoint;
    this.depType = depType;
  }
  /**
   * Clone a CellDep.
   *
   * @returns A cloned CellDep instance.
   *
   * @example
   * ```typescript
   * const cellDep1 = cellDep0.clone();
   * ```
   */
  clone() {
    return new CellDep_1(this.outPoint.clone(), this.depType);
  }
  /**
   * Creates a CellDep instance from a CellDepLike object.
   *
   * @param cellDep - A CellDepLike object or an instance of CellDep.
   * @returns A CellDep instance.
   *
   * @example
   * ```typescript
   * const cellDep = CellDep.from({
   *   outPoint: { txHash: "0x...", index: 0 },
   *   depType: "depGroup"
   * });
   * ```
   */
  static from(cellDep) {
    if (cellDep instanceof CellDep_1) {
      return cellDep;
    }
    return new CellDep_1(OutPoint.from(cellDep.outPoint), cellDep.depType);
  }
};
CellDep = CellDep_1 = __decorate3([
  barrel_exports.codec(barrel_exports.struct({
    outPoint: OutPoint,
    depType: barrel_exports.Uint8
  }))
], CellDep);
var CellDepVec = barrel_exports.vector(CellDep);
var WitnessArgs = WitnessArgs_1 = class WitnessArgs2 extends barrel_exports.Entity.Base() {
  /**
   * Creates an instance of WitnessArgs.
   *
   * @param lock - The optional lock field of the witness.
   * @param inputType - The optional input type field of the witness.
   * @param outputType - The optional output type field of the witness.
   */
  constructor(lock, inputType, outputType) {
    super();
    this.lock = lock;
    this.inputType = inputType;
    this.outputType = outputType;
  }
  /**
   * Creates a WitnessArgs instance from a WitnessArgsLike object.
   *
   * @param witnessArgs - A WitnessArgsLike object or an instance of WitnessArgs.
   * @returns A WitnessArgs instance.
   *
   * @example
   * ```typescript
   * const witnessArgs = WitnessArgs.from({
   *   lock: "0x...",
   *   inputType: "0x...",
   *   outputType: "0x..."
   * });
   * ```
   */
  static from(witnessArgs) {
    if (witnessArgs instanceof WitnessArgs_1) {
      return witnessArgs;
    }
    return new WitnessArgs_1(witnessArgs.lock ?? void 0, witnessArgs.inputType ?? void 0, witnessArgs.outputType ?? void 0);
  }
};
WitnessArgs = WitnessArgs_1 = __decorate3([
  barrel_exports.codec(barrel_exports.table({
    lock: barrel_exports.BytesOpt,
    inputType: barrel_exports.BytesOpt,
    outputType: barrel_exports.BytesOpt
  }))
], WitnessArgs);
var RawTransaction = barrel_exports.table({
  version: barrel_exports.Uint32,
  cellDeps: CellDepVec,
  headerDeps: barrel_exports.Byte32Vec,
  inputs: CellInputVec,
  outputs: CellOutputVec,
  outputsData: barrel_exports.BytesVec
});
var Transaction = Transaction_1 = class Transaction2 extends barrel_exports.Entity.Base() {
  /**
   * Creates an instance of Transaction.
   *
   * @param version - The version of the transaction.
   * @param cellDeps - The cell dependencies of the transaction.
   * @param headerDeps - The header dependencies of the transaction.
   * @param inputs - The inputs of the transaction.
   * @param outputs - The outputs of the transaction.
   * @param outputsData - The data associated with the outputs.
   * @param witnesses - The witnesses of the transaction.
   */
  constructor(version, cellDeps, headerDeps, inputs, outputs, outputsData, witnesses) {
    super();
    this.version = version;
    this.cellDeps = cellDeps;
    this.headerDeps = headerDeps;
    this.inputs = inputs;
    this.outputs = outputs;
    this.outputsData = outputsData;
    this.witnesses = witnesses;
  }
  static from(tx) {
    if (tx instanceof Transaction_1) {
      return tx;
    }
    const outputs = tx.outputs?.map((output, i) => {
      const o = CellOutput.from({
        ...output,
        capacity: output.capacity ?? 0
      });
      if (o.capacity === 0) {
        o.capacity = o.occupiedSize + (tx.outputsData?.[i]?.byteLength ?? 0);
      }
      return o;
    }) ?? [];
    const outputsData = outputs.map((_, i) => tx.outputsData?.[i] ?? new ArrayBuffer(0));
    if (tx.outputsData != null && outputsData.length < tx.outputsData.length) {
      outputsData.push(...tx.outputsData.slice(outputsData.length).map((d) => d));
    }
    return new Transaction_1(tx.version ?? 0, tx.cellDeps?.map((cellDep) => CellDep.from(cellDep)) ?? [], tx.headerDeps ?? [], tx.inputs?.map((input) => CellInput.from(input)) ?? [], outputs, outputsData, tx.witnesses ?? []);
  }
};
Transaction = Transaction_1 = __decorate3([
  barrel_exports.codec(barrel_exports.table({
    raw: RawTransaction,
    witnesses: barrel_exports.BytesVec
  }).mapIn((txLike) => {
    const tx = Transaction.from(txLike);
    return {
      raw: tx,
      witnesses: tx.witnesses
    };
  }).mapOut((tx) => Transaction.from({ ...tx.raw, witnesses: tx.witnesses })))
], Transaction);


var barrel_exports2 = {};
__export(barrel_exports2, {
  CELL_FIELD_CAPACITY: () => CELL_FIELD_CAPACITY2,
  CELL_FIELD_DATA_HASH: () => CELL_FIELD_DATA_HASH2,
  CELL_FIELD_LOCK: () => CELL_FIELD_LOCK2,
  CELL_FIELD_LOCK_HASH: () => CELL_FIELD_LOCK_HASH2,
  CELL_FIELD_OCCUPIED_CAPACITY: () => CELL_FIELD_OCCUPIED_CAPACITY2,
  CELL_FIELD_TYPE: () => CELL_FIELD_TYPE2,
  CELL_FIELD_TYPE_HASH: () => CELL_FIELD_TYPE_HASH2,
  HEADER_FIELD_EPOCH_LENGTH: () => HEADER_FIELD_EPOCH_LENGTH2,
  HEADER_FIELD_EPOCH_NUMBER: () => HEADER_FIELD_EPOCH_NUMBER2,
  HEADER_FIELD_EPOCH_START_BLOCK_NUMBER: () => HEADER_FIELD_EPOCH_START_BLOCK_NUMBER2,
  INDEX_OUT_OF_BOUND: () => INDEX_OUT_OF_BOUND2,
  INPUT_FIELD_OUT_POINT: () => INPUT_FIELD_OUT_POINT2,
  INPUT_FIELD_SINCE: () => INPUT_FIELD_SINCE2,
  INVALID_DATA: () => INVALID_DATA2,
  INVALID_FD: () => INVALID_FD2,
  ITEM_MISSING: () => ITEM_MISSING2,
  LENGTH_NOT_ENOUGH: () => LENGTH_NOT_ENOUGH2,
  MAX_FDS_CREATED: () => MAX_FDS_CREATED2,
  MAX_VMS_SPAWNED: () => MAX_VMS_SPAWNED2,
  OTHER_END_CLOSED: () => OTHER_END_CLOSED2,
  QueryIter: () => QueryIter,
  SCRIPT_HASH_TYPE_DATA: () => SCRIPT_HASH_TYPE_DATA3,
  SCRIPT_HASH_TYPE_DATA1: () => SCRIPT_HASH_TYPE_DATA12,
  SCRIPT_HASH_TYPE_DATA2: () => SCRIPT_HASH_TYPE_DATA22,
  SCRIPT_HASH_TYPE_TYPE: () => SCRIPT_HASH_TYPE_TYPE2,
  SOURCE_CELL_DEP: () => SOURCE_CELL_DEP2,
  SOURCE_GROUP_INPUT: () => SOURCE_GROUP_INPUT2,
  SOURCE_GROUP_OUTPUT: () => SOURCE_GROUP_OUTPUT2,
  SOURCE_HEADER_DEP: () => SOURCE_HEADER_DEP2,
  SOURCE_INPUT: () => SOURCE_INPUT2,
  SOURCE_OUTPUT: () => SOURCE_OUTPUT2,
  WAIT_FAILURE: () => WAIT_FAILURE2,
  checkTypeId: () => checkTypeId,
  findCellByDataHash: () => findCellByDataHash,
  loadCell: () => loadCell2,
  loadCellCapacity: () => loadCellCapacity,
  loadCellData: () => loadCellData2,
  loadCellLock: () => loadCellLock,
  loadCellLockHash: () => loadCellLockHash,
  loadCellOccupiedCapacity: () => loadCellOccupiedCapacity,
  loadCellType: () => loadCellType,
  loadCellTypeHash: () => loadCellTypeHash,
  loadHeader: () => loadHeader2,
  loadHeaderEpochLength: () => loadHeaderEpochLength,
  loadHeaderEpochNumber: () => loadHeaderEpochNumber,
  loadHeaderEpochStartBlockNumber: () => loadHeaderEpochStartBlockNumber,
  loadInput: () => loadInput2,
  loadInputOutPoint: () => loadInputOutPoint,
  loadInputSince: () => loadInputSince,
  loadScript: () => loadScript2,
  loadScriptHash: () => loadScriptHash2,
  loadTransaction: () => loadTransaction2,
  loadTxHash: () => loadTxHash2,
  loadWitness: () => loadWitness2,
  loadWitnessArgs: () => loadWitnessArgs,
  lookForDepWithDataHash: () => lookForDepWithDataHash,
  lookForDepWithHash2: () => lookForDepWithHash2,
  validateTypeId: () => validateTypeId
});


import * as bindings from "@ckb-js-std/bindings";
var SOURCE_CELL_DEP2 = bindings.SOURCE_CELL_DEP;
var SOURCE_HEADER_DEP2 = bindings.SOURCE_HEADER_DEP;
var SOURCE_INPUT2 = bindings.SOURCE_INPUT;
var SOURCE_OUTPUT2 = bindings.SOURCE_OUTPUT;
var SOURCE_GROUP_INPUT2 = bindings.SOURCE_GROUP_INPUT;
var SOURCE_GROUP_OUTPUT2 = bindings.SOURCE_GROUP_OUTPUT;
var CELL_FIELD_CAPACITY2 = bindings.CELL_FIELD_CAPACITY;
var CELL_FIELD_DATA_HASH2 = bindings.CELL_FIELD_DATA_HASH;
var CELL_FIELD_LOCK2 = bindings.CELL_FIELD_LOCK;
var CELL_FIELD_LOCK_HASH2 = bindings.CELL_FIELD_LOCK_HASH;
var CELL_FIELD_TYPE2 = bindings.CELL_FIELD_TYPE;
var CELL_FIELD_TYPE_HASH2 = bindings.CELL_FIELD_TYPE_HASH;
var CELL_FIELD_OCCUPIED_CAPACITY2 = bindings.CELL_FIELD_OCCUPIED_CAPACITY;
var HEADER_FIELD_EPOCH_NUMBER2 = bindings.HEADER_FIELD_EPOCH_NUMBER;
var HEADER_FIELD_EPOCH_START_BLOCK_NUMBER2 = bindings.HEADER_FIELD_EPOCH_START_BLOCK_NUMBER;
var HEADER_FIELD_EPOCH_LENGTH2 = bindings.HEADER_FIELD_EPOCH_LENGTH;
var INPUT_FIELD_OUT_POINT2 = bindings.INPUT_FIELD_OUT_POINT;
var INPUT_FIELD_SINCE2 = bindings.INPUT_FIELD_SINCE;
var SCRIPT_HASH_TYPE_DATA3 = bindings.SCRIPT_HASH_TYPE_DATA;
var SCRIPT_HASH_TYPE_TYPE2 = bindings.SCRIPT_HASH_TYPE_TYPE;
var SCRIPT_HASH_TYPE_DATA12 = bindings.SCRIPT_HASH_TYPE_DATA1;
var SCRIPT_HASH_TYPE_DATA22 = bindings.SCRIPT_HASH_TYPE_DATA2;
var INDEX_OUT_OF_BOUND2 = bindings.INDEX_OUT_OF_BOUND;
var ITEM_MISSING2 = bindings.ITEM_MISSING;
var LENGTH_NOT_ENOUGH2 = bindings.LENGTH_NOT_ENOUGH;
var INVALID_DATA2 = bindings.INVALID_DATA;
var WAIT_FAILURE2 = bindings.WAIT_FAILURE;
var INVALID_FD2 = bindings.INVALID_FD;
var OTHER_END_CLOSED2 = bindings.OTHER_END_CLOSED;
var MAX_VMS_SPAWNED2 = bindings.MAX_VMS_SPAWNED;
var MAX_FDS_CREATED2 = bindings.MAX_FDS_CREATED;
function loadCell2(index, source) {
  let bytes = bindings.loadCell(index, source);
  return CellOutput.fromBytes(bytes);
}
function loadInput2(index, source) {
  let bytes = bindings.loadInput(index, source);
  return CellInput.fromBytes(bytes);
}
function loadWitness2(index, source) {
  let bytes = bindings.loadWitness(index, source);
  return bytes;
}
function loadWitnessArgs(index, source) {
  let bytes = bindings.loadWitness(index, source);
  return WitnessArgs.fromBytes(bytes);
}
function loadTransaction2() {
  let bytes = bindings.loadTransaction();
  return Transaction.fromBytes(bytes);
}
function loadTxHash2() {
  let bytes = bindings.loadTxHash();
  return bytes;
}
function loadScriptHash2() {
  let bytes = bindings.loadScriptHash();
  return bytes;
}
function loadCellCapacity(index, source) {
  let bytes = bindings.loadCellByField(index, source, bindings.CELL_FIELD_CAPACITY);
  return numFromBytes(bytes);
}
function loadCellOccupiedCapacity(index, source) {
  let bytes = bindings.loadCellByField(index, source, bindings.CELL_FIELD_OCCUPIED_CAPACITY);
  return numFromBytes(bytes);
}
function loadCellData2(index, source) {
  let bytes = bindings.loadCellData(index, source);
  return bytes;
}
function loadCellTypeHash(index, source) {
  try {
    let bytes = bindings.loadCellByField(index, source, bindings.CELL_FIELD_TYPE_HASH);
    return bytes;
  } catch (e) {
    if (e.errorCode === bindings.ITEM_MISSING) {
      return null;
    } else {
      throw e;
    }
  }
}
function loadCellLock(index, source) {
  let bytes = bindings.loadCellByField(index, source, bindings.CELL_FIELD_LOCK);
  return Script.fromBytes(bytes);
}
function loadCellLockHash(index, source) {
  let bytes = bindings.loadCellByField(index, source, bindings.CELL_FIELD_LOCK_HASH);
  return bytes;
}
function loadCellType(index, source) {
  try {
    let bytes = bindings.loadCellByField(index, source, bindings.CELL_FIELD_TYPE);
    return Script.fromBytes(bytes);
  } catch (e) {
    if (e.errorCode === bindings.ITEM_MISSING) {
      return null;
    } else {
      throw e;
    }
  }
}
function loadHeaderEpochNumber(index, source) {
  let bytes = bindings.loadHeaderByField(index, source, bindings.HEADER_FIELD_EPOCH_NUMBER);
  return numFromBytes(bytes);
}
function loadHeaderEpochStartBlockNumber(index, source) {
  let bytes = bindings.loadHeaderByField(index, source, bindings.HEADER_FIELD_EPOCH_START_BLOCK_NUMBER);
  return numFromBytes(bytes);
}
function loadHeaderEpochLength(index, source) {
  let bytes = bindings.loadHeaderByField(index, source, bindings.HEADER_FIELD_EPOCH_LENGTH);
  return numFromBytes(bytes);
}
function loadHeader2(index, source) {
  let bytes = bindings.loadHeader(index, source);
  return Header.decode(bytes);
}
function loadInputSince(index, source) {
  let bytes = bindings.loadInputByField(index, source, bindings.INPUT_FIELD_SINCE);
  return numFromBytes(bytes);
}
function loadInputOutPoint(index, source) {
  let bytes = bindings.loadInputByField(index, source, bindings.INPUT_FIELD_OUT_POINT);
  return OutPoint.fromBytes(bytes);
}
function loadScript2() {
  let bytes = bindings.loadScript();
  return Script.fromBytes(bytes);
}
var QueryIter = class {
  /**
   * Creates a new QueryIter
   * @param queryFn - A high level query function, which accepts (index, source) as args
   * @param source - The source to query from
   */
  constructor(queryFn, source) {
    this.queryFn = queryFn;
    this.index = 0;
    this.source = source;
  }
  /**
   * Gets the next item in the iteration
   * @returns The next item or undefined if iteration is complete
   */
  next() {
    try {
      const item = this.queryFn(this.index, this.source);
      this.index += 1;
      return { value: item, done: false };
    } catch (err) {
      if (err.errorCode === bindings.INDEX_OUT_OF_BOUND) {
        return { value: void 0, done: true };
      }
      throw new Error(`QueryIter error: ${err.message || err}`);
    }
  }
  /**
   * Makes QueryIter iterable, allowing it to be used in for...of loops
   */
  [Symbol.iterator]() {
    return this;
  }
  /**
   * Converts the iterator to an array
   * @returns Array containing all items
   */
  toArray() {
    const results = [];
    for (const item of this) {
      results.push(item);
    }
    return results;
  }
};
function findCellByDataHash(dataHash, source) {
  if (dataHash.byteLength !== 32) {
    throw new Error("dataHash must be 32 bytes");
  }
  for (let i = 0; ; i++) {
    try {
      const hash = bindings.loadCellByField(i, source, bindings.CELL_FIELD_DATA_HASH);
      if (bytesEq(hash, dataHash)) {
        return i;
      }
    } catch (err) {
      if (err.errorCode === bindings.INDEX_OUT_OF_BOUND) {
        break;
      }
      throw err;
    }
  }
  return null;
}
function lookForDepWithHash2(codeHash, hashType) {
  if (codeHash.byteLength !== 32) {
    throw new Error("codeHash must be 32 bytes");
  }
  const field = hashType === bindings.SCRIPT_HASH_TYPE_TYPE ? bindings.CELL_FIELD_TYPE_HASH : bindings.CELL_FIELD_DATA_HASH;
  let current = 0;
  while (true) {
    try {
      const hash = bindings.loadCellByField(current, bindings.SOURCE_CELL_DEP, field);
      if (bytesEq(hash, codeHash)) {
        return current;
      }
    } catch (err) {
      if (err.errorCode === bindings.ITEM_MISSING) {
      } else if (err.errorCode === bindings.INDEX_OUT_OF_BOUND) {
        throw err;
      } else {
        throw err;
      }
    }
    current++;
  }
}
function lookForDepWithDataHash(dataHash) {
  return lookForDepWithHash2(dataHash, bindings.SCRIPT_HASH_TYPE_DATA);
}


import { SOURCE_OUTPUT as SOURCE_OUTPUT3, SOURCE_INPUT as SOURCE_INPUT3, SOURCE_GROUP_INPUT as SOURCE_GROUP_INPUT3, SOURCE_GROUP_OUTPUT as SOURCE_GROUP_OUTPUT3, CELL_FIELD_CAPACITY as CELL_FIELD_CAPACITY3, loadScriptHash as loadScriptHash3, loadCellByField as loadCellByField2 } from "@ckb-js-std/bindings";
function isCellPresent(index, source) {
  try {
    loadCellByField2(index, source, CELL_FIELD_CAPACITY3);
    return true;
  } catch (_) {
    return false;
  }
}
function locateIndex() {
  const hash = loadScriptHash3();
  const query = new QueryIter((i, s) => loadCellTypeHash(i, s), SOURCE_OUTPUT3);
  const index = query.toArray().findIndex((typeHash) => typeHash && bytesEq(typeHash, hash));
  if (index === -1)
    throw new Error("TypeIDError");
  return index;
}
function validateTypeId(typeId) {
  if (isCellPresent(1, SOURCE_GROUP_INPUT3) || isCellPresent(1, SOURCE_GROUP_OUTPUT3)) {
    throw new Error("validateTypeId error");
  }
  if (!isCellPresent(0, SOURCE_GROUP_INPUT3)) {
    const index = locateIndex();
    const input = loadInput2(0, SOURCE_INPUT3);
    const calculatedId = hashTypeId(input, index);
    if (!bytesEq(calculatedId, typeId)) {
      throw new Error("TypeIDError");
    }
  }
}
function loadIdFromArgs(offset) {
  const script = loadScript2();
  const args = script.args;
  if (offset + 32 > args.byteLength) {
    throw new Error("loadIdFromArgs error");
  }
  return args.slice(offset, offset + 32);
}
function checkTypeId(offset) {
  const typeId = loadIdFromArgs(offset);
  validateTypeId(typeId);
}


function main() {
  const args = barrel_exports2.loadScript().args;
  if (args.byteLength !== 67) return 41;
  const ownerLockHash = args.slice(35);
  if (bytesEq(ownerLockHash, loadScriptHash4())) return 43;
  const inputLocks = new barrel_exports2.QueryIter(barrel_exports2.loadCellLockHash, SOURCE_INPUT4);
  for (const lockHash of inputLocks) {
    if (bytesEq(lockHash, ownerLockHash)) return 0;
  }
  return 42;
}
exit(main());

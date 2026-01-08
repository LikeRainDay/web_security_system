package utils

import (
	"encoding/binary"
	"math/bits"
)

// MurmurHash3 constants
const (
	c1_32 uint32 = 0xcc9e2d51
	c2_32 uint32 = 0x1b873593
	c1_64 uint64 = 0x87c37b91114253d5
	c2_64 uint64 = 0x4cf5ad432745937f
)

/**
 * MurmurHash3 32-bit implementation
 * 参考 FingerprintJS 使用的哈希算法
 */
func MurmurHash3_32(data []byte, seed uint32) uint32 {
	length := len(data)
	nblocks := length / 4

	h1 := seed

	// Body
	for i := 0; i < nblocks; i++ {
		k1 := binary.LittleEndian.Uint32(data[i*4:])

		k1 *= c1_32
		k1 = bits.RotateLeft32(k1, 15)
		k1 *= c2_32

		h1 ^= k1
		h1 = bits.RotateLeft32(h1, 13)
		h1 = h1*5 + 0xe6546b64
	}

	// Tail
	tail := data[nblocks*4:]
	var k1 uint32

	switch len(tail) & 3 {
	case 3:
		k1 ^= uint32(tail[2]) << 16
		fallthrough
	case 2:
		k1 ^= uint32(tail[1]) << 8
		fallthrough
	case 1:
		k1 ^= uint32(tail[0])
		k1 *= c1_32
		k1 = bits.RotateLeft32(k1, 15)
		k1 *= c2_32
		h1 ^= k1
	}

	// Finalization
	h1 ^= uint32(length)
	h1 = fmix32(h1)

	return h1
}

/**
 * MurmurHash3 128-bit implementation (x64 version)
 * 完全对标 FingerprintJS 的 x64hash128
 */
func MurmurHash3_128(data []byte, seed uint64) string {
	length := len(data)
	nblocks := length / 16

	h1 := seed
	h2 := seed

	// Body
	for i := 0; i < nblocks; i++ {
		k1 := binary.LittleEndian.Uint64(data[i*16:])
		k2 := binary.LittleEndian.Uint64(data[i*16+8:])

		k1 *= c1_64
		k1 = bits.RotateLeft64(k1, 31)
		k1 *= c2_64
		h1 ^= k1

		h1 = bits.RotateLeft64(h1, 27)
		h1 += h2
		h1 = h1*5 + 0x52dce729

		k2 *= c2_64
		k2 = bits.RotateLeft64(k2, 33)
		k2 *= c1_64
		h2 ^= k2

		h2 = bits.RotateLeft64(h2, 31)
		h2 += h1
		h2 = h2*5 + 0x38495ab5
	}

	// Tail
	tail := data[nblocks*16:]
	var k1, k2 uint64

	switch len(tail) {
	case 15:
		k2 ^= uint64(tail[14]) << 48
		fallthrough
	case 14:
		k2 ^= uint64(tail[13]) << 40
		fallthrough
	case 13:
		k2 ^= uint64(tail[12]) << 32
		fallthrough
	case 12:
		k2 ^= uint64(tail[11]) << 24
		fallthrough
	case 11:
		k2 ^= uint64(tail[10]) << 16
		fallthrough
	case 10:
		k2 ^= uint64(tail[9]) << 8
		fallthrough
	case 9:
		k2 ^= uint64(tail[8])
		k2 *= c2_64
		k2 = bits.RotateLeft64(k2, 33)
		k2 *= c1_64
		h2 ^= k2
		fallthrough
	case 8:
		k1 ^= uint64(tail[7]) << 56
		fallthrough
	case 7:
		k1 ^= uint64(tail[6]) << 48
		fallthrough
	case 6:
		k1 ^= uint64(tail[5]) << 40
		fallthrough
	case 5:
		k1 ^= uint64(tail[4]) << 32
		fallthrough
	case 4:
		k1 ^= uint64(tail[3]) << 24
		fallthrough
	case 3:
		k1 ^= uint64(tail[2]) << 16
		fallthrough
	case 2:
		k1 ^= uint64(tail[1]) << 8
		fallthrough
	case 1:
		k1 ^= uint64(tail[0])
		k1 *= c1_64
		k1 = bits.RotateLeft64(k1, 31)
		k1 *= c2_64
		h1 ^= k1
	}

	// Finalization
	h1 ^= uint64(length)
	h2 ^= uint64(length)

	h1 += h2
	h2 += h1

	h1 = fmix64(h1)
	h2 = fmix64(h2)

	h1 += h2
	h2 += h1

	// 转换为32字符的十六进制字符串（与 FingerprintJS 一致）
	return toHex128(h1, h2)
}

// fmix32 - 32位终混函数
func fmix32(h uint32) uint32 {
	h ^= h >> 16
	h *= 0x85ebca6b
	h ^= h >> 13
	h *= 0xc2b2ae35
	h ^= h >> 16
	return h
}

// fmix64 - 64位终混函数
func fmix64(k uint64) uint64 {
	k ^= k >> 33
	k *= 0xff51afd7ed558ccd
	k ^= k >> 33
	k *= 0xc4ceb9fe1a85ec53
	k ^= k >> 33
	return k
}

// toHex128 - 将两个64位整数转换为32字符的十六进制字符串
func toHex128(h1, h2 uint64) string {
	result := make([]byte, 32)
	const hexChars = "0123456789abcdef"

	// h1 的 16 个十六进制字符
	for i := 0; i < 16; i++ {
		result[15-i] = hexChars[h1&0xf]
		h1 >>= 4
	}

	// h2 的 16 个十六进制字符
	for i := 0; i < 16; i++ {
		result[31-i] = hexChars[h2&0xf]
		h2 >>= 4
	}

	return string(result)
}

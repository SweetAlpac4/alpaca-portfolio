// The offline lightmap baker consumes triangles in the original draw order.
export function expand(values, indices, stride) {
  const result = new Float32Array(indices.length * stride)
  for (let i = 0; i < indices.length; i++) {
    const offset = indices[i] * stride
    if (offset + stride > values.length) throw Error('Invalid mesh index')
    for (let j = 0; j < stride; j++) result[i * stride + j] = values[offset + j]
  }
  return result
}

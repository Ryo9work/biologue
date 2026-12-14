// three.js 付属の部品（lib/jsm/ の GLTFLoader など。ES module で 'three' を import する）に、
// 先に読んだ three.min.js（グローバルの THREE）をそのまま渡す橋渡し。three の実体を2つにしないため（2つあると instanceof が食い違う）。
// 3d.html の importmap で 'three' をこのファイルに向けている。jsm の部品を足して名前が足りなければ、ここに足す
export const {
  AnimationClip, Bone, Box3, BufferAttribute, BufferGeometry, ClampToEdgeWrapping, Color, ColorManagement, DirectionalLight, DoubleSide,
  FileLoader, Float32BufferAttribute, FrontSide, Group, ImageBitmapLoader, InstancedBufferAttribute, InstancedMesh, InterleavedBuffer,
  InterleavedBufferAttribute, Interpolant, InterpolateDiscrete, InterpolateLinear, Line, LineBasicMaterial, LineLoop, LineSegments,
  LinearFilter, LinearMipmapLinearFilter, LinearMipmapNearestFilter, LinearSRGBColorSpace, Loader, LoaderUtils, Material, MathUtils,
  Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, MirroredRepeatWrapping, NearestFilter,
  NearestMipmapLinearFilter, NearestMipmapNearestFilter, NumberKeyframeTrack, Object3D, OrthographicCamera, PerspectiveCamera,
  PointLight, Points, PointsMaterial, PropertyBinding, Quaternion, QuaternionKeyframeTrack, RepeatWrapping, SRGBColorSpace, Skeleton,
  SkinnedMesh, Sphere, SpotLight, Texture, TextureLoader, TriangleFanDrawMode, TriangleStripDrawMode, TrianglesDrawMode, Vector2,
  Vector3, VectorKeyframeTrack
} = globalThis.THREE;

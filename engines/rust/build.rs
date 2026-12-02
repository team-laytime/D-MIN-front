fn main() {
    let protoc = protoc_bin_vendored::protoc_bin_path().expect("vendored protoc");
    let mut config = prost_build::Config::new();
    config.protoc_executable(protoc);
    config
        .compile_protos(
            &["proto/cp_model.proto", "proto/sat_parameters.proto"],
            &["proto"],
        )
        .expect("compile OR-Tools protobuf schema");
    println!("cargo:rerun-if-changed=proto");
}

pub mod costs;
pub mod defaults;
pub mod http;
pub mod input;
pub mod model;
pub mod native;
pub mod prepare;
mod request_schema;
pub mod service;
pub mod tanks;
pub mod time;
#[allow(clippy::doc_overindented_list_items)] // Upstream protobuf comments.
pub mod proto {
    include!(concat!(env!("OUT_DIR"), "/operations_research.sat.rs"));
}
pub type Result<T> = std::result::Result<T, String>;

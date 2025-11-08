/* eslint-disable no-undef */
const { gql } = require('apollo-server-express');

const typeDefs = gql`
  type User {
    id: ID!
    name: String!
    email: String!
    avatar: String
    bio: String
    followers: [User]
    following: [User]
    followersCount: Int!
    followingCount: Int!
    posts: [Post]
    createdAt: String!
    updatedAt: String!
  }

  type Like {
    id: ID!
    user: User!
    post: Post!
    createdAt: String!
  }

  type Comment {
    id: ID!
    text: String!
    author: User!
    post: Post!
    likes: [User]
    createdAt: String!
    updatedAt: String!
  }

  type Post {
    id: ID!
    content: String!
    author: User!
    likes: [Like]
    comments: [Comment]
    image: String
    tags: [String]
    likesCount: Int!
    commentsCount: Int!
    createdAt: String!
    updatedAt: String!
  }

  type Message {
    id: ID!
    text: String!
    sender: User!
    receiver: User
    room: String
    createdAt: String!
  }

  type AuthPayload {
    token: String!
    user: User!
  }

  type Query {
    # Posts queries
    getPosts(limit: Int, page: Int): [Post]
    getPost(id: ID!): Post
    getUserPosts(userId: ID!): [Post]
    getFeed(limit: Int, page: Int): [Post]
    searchPosts(query: String!): [Post]
    
    # User queries
    getUsers(limit: Int, page: Int): [User]
    getUser(id: ID!): User
    getCurrentUser: User
    searchUsers(query: String!): [User]
  }

  type Mutation {
    # Auth mutations
    register(name: String!, email: String!, password: String!): AuthPayload
    login(email: String!, password: String!): AuthPayload
    logout: Boolean
    
    # Post mutations
    createPost(content: String!, image: String, tags: [String]): Post
    updatePost(id: ID!, content: String!): Post
    deletePost(id: ID!): Boolean
    
    # Like mutations
    likePost(postId: ID!): Post
    unlikePost(postId: ID!): Post
    
    # Comment mutations
    addComment(postId: ID!, text: String!): Comment
    
    # User mutations
    updateProfile(name: String, bio: String, avatar: String): User
    followUser(userId: ID!): User
    unfollowUser(userId: ID!): User
  }

  type Subscription {
    # Post subscriptions
    postAdded: Post
    postUpdated: Post
    postDeleted: ID
    
    # Like subscriptions
    postLiked: Like
    postUnliked: Like
    
    # Comment subscriptions
    commentAdded: Comment
  }
`;

module.exports = typeDefs;